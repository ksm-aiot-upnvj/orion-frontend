import { initIcons, showToast } from './ui.js';
import { API_ROUTES, PAGE_URLS, APP_BASE_URL, apiUrl } from './api.js';

const AUTH_USER_KEY = 'aiot_auth_user';
const AUTH_TOKEN_KEY = 'aiot_auth_token';
const AUTH_REFRESH_TOKEN_KEY = 'aiot_refresh_token';
// SSOT-07: legacy keys that must never survive a logout (written by older builds).
const LEGACY_AUTH_KEYS = ['ksm_user'];

let sessionTimerId = null;
let sessionCheckIntervalId = null;
let refreshPromise = null;
let visibilityRefreshHandler = null;

/**
 * Safely parse base64url JWT payload
 */
export function parseJwtPayload(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch (err) {
    console.warn('Gagal membaca payload token:', err);
    return null;
  }
}

/**
 * Check if the stored JWT token has expired
 */
export function isTokenExpired(token = getAuthToken()) {
  if (!token) return true;

  const payload = parseJwtPayload(token);
  if (!payload || !payload.exp) {
    return true;
  }

  // exp is in seconds; check with a 5-second buffer for clock skew
  const expirationMs = payload.exp * 1000;
  return Date.now() >= expirationMs - 5000;
}

/**
 * Get remaining milliseconds until the current token expires
 */
export function getTokenRemainingTime(token = getAuthToken()) {
  if (!token) return Infinity;
  const payload = parseJwtPayload(token);
  if (!payload || !payload.exp) return 0;
  const remaining = payload.exp * 1000 - Date.now();
  return Math.max(0, remaining);
}

/**
 * Get currently authenticated user object from localStorage
 */
export function getAuthUser() {
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Get JWT access token from localStorage
 */
export function getAuthToken() {
  return localStorage.getItem(AUTH_TOKEN_KEY);
}

/**
 * Get long-lived JWT refresh token from localStorage
 */
export function getRefreshToken() {
  return localStorage.getItem(AUTH_REFRESH_TOKEN_KEY);
}

/**
 * Persist the authenticated user object under the canonical auth key.
 * (SSOT-07: the single writer for authenticated identity state.)
 */
export function setAuthUser(user) {
  if (user) localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  else localStorage.removeItem(AUTH_USER_KEY);
}

/**
 * Clear stored auth session from localStorage
 */
export function clearAuthSession() {
  localStorage.removeItem(AUTH_USER_KEY);
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_REFRESH_TOKEN_KEY);
  // SSOT-07: purge every legacy/duplicate identity key so no stale session survives.
  LEGACY_AUTH_KEYS.forEach((key) => localStorage.removeItem(key));
  if (sessionTimerId) clearTimeout(sessionTimerId);
  if (sessionCheckIntervalId) clearInterval(sessionCheckIntervalId);
  if (visibilityRefreshHandler) {
    window.removeEventListener('focus', visibilityRefreshHandler);
    document.removeEventListener('visibilitychange', visibilityRefreshHandler);
    visibilityRefreshHandler = null;
  }
}

async function renewSession() {
  const refreshToken = getRefreshToken();
  if (isTokenExpired(refreshToken)) return 'expired';
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const res = await fetch(apiUrl(API_ROUTES.refresh), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (res.status === 401 || res.status === 403) return 'expired';
      if (!res.ok) return 'unavailable';

      const data = await res.json();
      // Logout or another login may have happened while the request was pending.
      if (getRefreshToken() !== refreshToken) {
        return isTokenExpired() ? 'expired' : 'valid';
      }
      if (isTokenExpired(data.access_token || null)) return 'unavailable';
      localStorage.setItem(AUTH_TOKEN_KEY, data.access_token);
      if (data.refresh_token) localStorage.setItem(AUTH_REFRESH_TOKEN_KEY, data.refresh_token);
      return 'valid';
    } catch {
      return 'unavailable';
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export async function getValidAccessToken() {
  if (!isTokenExpired()) return getAuthToken();
  return (await renewSession()) === 'valid' ? getAuthToken() : null;
}

async function validateERPSession(token) {
  const res = await fetch(apiUrl(API_ROUTES.session), {
    headers: { Authorization: 'Bearer ' + token },
  });
  if (res.status === 401) return { status: 'expired' };
  if (res.status === 403) return { status: 'denied' };
  if (!res.ok) return { status: 'unavailable' };
  return { status: 'valid', user: await res.json() };
}

export async function restoreSession() {
  const initialToken = getAuthToken();
  const initialRefresh = getRefreshToken();
  if (!initialToken && !initialRefresh) return { status: 'guest' };

  try {
    if (isTokenExpired(initialToken)) {
      const status = await renewSession();
      if (status !== 'valid') {
        if (status === 'expired' && getRefreshToken() === initialRefresh) clearAuthSession();
        return { status };
      }
    }

    const token = getAuthToken();
    const result = await validateERPSession(token);
    if (token !== getAuthToken()) {
      return getAuthToken() ? restoreSession() : { status: 'guest' };
    }
    if (result.status === 'valid') {
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(result.user));
    } else if (result.status === 'denied' || result.status === 'expired') {
      clearAuthSession();
    }
    return result;
  } catch {
    return { status: 'unavailable' };
  }
}

export async function login(studentId, password) {
  try {
    const res = await fetch(apiUrl(API_ROUTES.login), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ student_id: studentId.trim(), password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        success: false,
        message: typeof data.detail === 'string' ? data.detail : 'Gagal login. Silakan coba lagi.',
      };
    }
    if (!data.access_token) return { success: false, message: 'Server tidak memberikan sesi login.' };

    const session = await validateERPSession(data.access_token);
    if (session.status !== 'valid') {
      const message = session.status === 'denied'
        ? 'Akun Anda tidak memiliki hak akses ke ERP.'
        : 'Sesi login gagal diverifikasi. Silakan coba lagi.';
      return { success: false, message };
    }

    localStorage.setItem(AUTH_TOKEN_KEY, data.access_token);
    if (data.refresh_token) {
      localStorage.setItem(AUTH_REFRESH_TOKEN_KEY, data.refresh_token);
    } else {
      localStorage.removeItem(AUTH_REFRESH_TOKEN_KEY);
    }
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(session.user));
    return { success: true, user: session.user };
  } catch {
    return { success: false, message: 'Gagal terhubung ke server autentikasi.' };
  }
}

export async function initPublicSessionLinks() {
  const session = await restoreSession();
  if (session.status === 'unavailable') {
    showToast('Sesi belum dapat diperiksa. Muat ulang halaman untuk mencoba lagi.', 'warning');
  }
  if (session.status !== 'valid') return session;

  for (const areaId of ['desktop-login-area', 'mobile-login-area']) {
    const area = document.getElementById(areaId);
    if (!area) continue;
    const link = document.createElement('a');
    link.href = PAGE_URLS.selection;
    link.className = 'inline-flex justify-center rounded-lg bg-white px-3 py-2 text-xs font-bold text-[#301057] hover:bg-purple-50';
    if (areaId === 'mobile-login-area') link.classList.add('w-full');
    link.textContent = 'Masuk Dashboard';
    area.replaceChildren(link);
    if (areaId === 'desktop-login-area') {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ml-2 rounded-lg border border-white/20 px-3 py-2 text-xs text-white hover:bg-red-900/60';
      button.textContent = 'Keluar';
      button.addEventListener('click', () => logout());
      area.appendChild(button);
    }
  }
  initIcons();
  return session;
}

/**
 * Logout pengurus session and redirect to landing page
 */
export async function logout(redirect = true) {
  const hadSession = Boolean(getAuthToken() || getRefreshToken());
  let serverRevoked = !hadSession;

  if (hadSession) {
    const accessToken = await getValidAccessToken();
    if (accessToken) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      try {
        const response = await fetch(apiUrl(API_ROUTES.logout), {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: controller.signal,
          keepalive: true,
        });
        serverRevoked = response.ok || response.status === 401;
      } catch {
        serverRevoked = false;
      } finally {
        clearTimeout(timeoutId);
      }
    }
  }

  clearAuthSession();
  showToast(
    serverRevoked
      ? 'Anda telah logout dan sesi akun dicabut dari server.'
      : 'Sesi lokal dihapus, tetapi server belum dapat dihubungi untuk mencabut sesi.',
    serverRevoked ? 'info' : 'warning'
  );
  if (redirect) {
    setTimeout(() => {
      window.location.href = `${APP_BASE_URL}`;
    }, 400);
  }
}

export async function requireAuth() {
  const session = await restoreSession();
  if (session.status === 'valid') return session.user;

  if (session.status === 'unavailable') {
    const notice = document.createElement('div');
    notice.className = 'mx-4 my-6 rounded-xl border border-purple-700 bg-[#240d42] p-5 text-sm text-white';
    notice.setAttribute('role', 'alert');
    notice.textContent = 'Sesi gagal diperiksa. Periksa koneksi dan coba lagi. ';
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'btn-primary-purple ml-2';
    retry.textContent = 'Coba lagi';
    retry.addEventListener('click', () => window.location.reload());
    notice.appendChild(retry);
    document.body.prepend(notice);
    return null;
  }

  const expired = session.status === 'expired' ? '&expired=1' : '';
  window.location.replace(APP_BASE_URL + '?login_required=1' + expired);
  return null;
}

export function initSessionWatcher(onSessionExpired) {
  if (sessionTimerId) clearTimeout(sessionTimerId);
  if (sessionCheckIntervalId) clearInterval(sessionCheckIntervalId);
  if (visibilityRefreshHandler) {
    window.removeEventListener('focus', visibilityRefreshHandler);
    document.removeEventListener('visibilitychange', visibilityRefreshHandler);
  }

  async function refreshIfNeeded() {
    if (document.visibilityState === 'hidden' || getTokenRemainingTime() > 120_000) return;
    const status = await renewSession();
    if (status === 'valid') {
      initSessionWatcher(onSessionExpired);
    } else if (status === 'expired' && isTokenExpired()) {
      onSessionExpired();
    }
  }

  sessionTimerId = setTimeout(refreshIfNeeded, Math.max(1000, getTokenRemainingTime() - 120_000));
  sessionCheckIntervalId = setInterval(refreshIfNeeded, 30_000);
  visibilityRefreshHandler = refreshIfNeeded;
  window.addEventListener('focus', visibilityRefreshHandler);
  document.addEventListener('visibilitychange', visibilityRefreshHandler);
}
