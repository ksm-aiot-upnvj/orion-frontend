/**
 * Single source of truth for backend API endpoints and frontend page URLs.
 * Path segments that come from data are URL-encoded here so callers never build URLs by hand.
 */

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/orion/api/v1';

const seg = (value) => encodeURIComponent(String(value));

export const API_ROUTES = {
  login: '/auth/login',
  refresh: '/auth/refresh',
  logout: '/auth/logout',
  session: '/auth/session',
  me: '/auth/me',
  myPassword: '/auth/me/password',

  members: '/members',
  memberStats: '/members/stats',
  publicMembers: '/members/public',
  memberImports: '/members/imports',
  member: (id) => `/members/${seg(id)}`,
  alumniProfile: (id) => `/members/${seg(id)}/alumni-profile`,
  memberAccess: (id) => `/members/${seg(id)}/access`,
  memberPassword: (id) => `/members/${seg(id)}/password`,

  registrations: '/registrations',
  registrationExport: '/registrations/export',
  registrationBulkDelete: '/registrations/bulk-delete',
  intakeStatus: '/registrations/intake-status',
  registration: (id) => `/registrations/${seg(id)}`,
  registrationApprove: (id) => `/registrations/${seg(id)}/approve`,
  registrationReject: (id) => `/registrations/${seg(id)}/reject`,

  auditLogs: '/audit-logs',

  avatarUploads: '/uploads/avatars',
  cvUploads: '/uploads/cvs',
  // Stored file paths ('avatars/<uuid>.webp', 'tmp/cvs/<uuid>.pdf') are served under /uploads/
  upload: (relativePath) => `/uploads/${String(relativePath).replace(/^\/+|^uploads\//g, '')}`,
};

/** Build an absolute API URL, with an optional query object ({ key: value }, empty values skipped). */
export function apiUrl(path, query) {
  const url = `${API_BASE_URL}${path}`;
  if (!query) return url;
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, value);
  });
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

// SSOT-06: single source of truth for the app base path; other modules import this
// instead of re-deriving it from import.meta.env.BASE_URL.
export const APP_BASE_URL = import.meta.env.BASE_URL;

/** Clean page URLs (no /pages/ segment, no .html, no trailing slash). */
export const PAGE_URLS = {
  home: APP_BASE_URL,
  registration: `${APP_BASE_URL}registration`,
  profile: `${APP_BASE_URL}profile`,
  selection: `${APP_BASE_URL}selection`,
  members: `${APP_BASE_URL}members`,
  inventory: `${APP_BASE_URL}inventory`,
  finance: `${APP_BASE_URL}finance`,
  archive: `${APP_BASE_URL}archive`,
  log: `${APP_BASE_URL}log`,
};
