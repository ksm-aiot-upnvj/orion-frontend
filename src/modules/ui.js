import { API_ROUTES, apiUrl } from './api.js';
import { createIcons, icons } from 'lucide';
import * as allLucideIcons from 'lucide';

// ==========================================
// SEC-10: CSP-COMPLIANT GLOBAL EVENT HANDLERS
// ==========================================
// The enforcing Content-Security-Policy (nginx.conf) no longer grants `'unsafe-inline'`
// for scripts, so inline handler attributes (`onerror="..."`, `onclick="..."`) injected
// through innerHTML are rejected by the browser. These two delegated listeners replace them:
//   - a capture-phase `error` listener on `window` (image `error` events do not bubble)
//     covers the `<img>` fallbacks that used to be `onerror` attributes:
//       data-fallback-src    -> swap to that URL once (the attribute is removed first so a
//                               failing fallback can never loop)
//       data-fallback-text   -> show the value as the parent element's text
//       data-remove-on-error -> remove the element from the DOM
//   - a click listener covers `data-dismiss-parent` buttons (e.g. the toast close button).
// ui.js is imported by every page entry script, so these are registered once per page.
if (typeof window !== 'undefined') {
  window.addEventListener('error', (event) => {
    const el = event.target;
    if (!(el instanceof HTMLImageElement)) return;
    if (el.dataset.fallbackSrc) {
      const fallback = el.dataset.fallbackSrc;
      delete el.dataset.fallbackSrc;
      el.src = fallback;
    } else if (el.dataset.fallbackText !== undefined) {
      if (el.parentElement) el.parentElement.innerText = el.dataset.fallbackText;
    } else if (el.hasAttribute('data-remove-on-error')) {
      el.remove();
    }
  }, true);

  document.addEventListener('click', (event) => {
    const dismiss = event.target.closest('[data-dismiss-parent]');
    if (dismiss && dismiss.parentElement) dismiss.parentElement.remove();
  });
}

// ==========================================
// HTML / CSV ESCAPING HELPERS (SEC-03, SEC-12)
// ==========================================

/**
 * SEC-03: Escape a value before interpolating it into an HTML template string.
 * null/undefined -> ''; other values are coerced with String(). `&` is replaced first,
 * then `<`, `>`, `"`, `'` and `/` (the latter as `&#x2F;` so a value can never break out
 * of an injected `</script>` context). Use this at EVERY dynamic interpolation point.
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#x27;')
    .replaceAll('/', '&#x2F;');
}

/**
 * SEC-12: Neutralise CSV formula injection. Cells starting with `= + - @ `, TAB (0x09)
 * or CR (0x0D) are prefixed with a single quote and the field is always double-quoted.
 */
export function csvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const neutralised = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralised.replaceAll('"', '""')}"`;
}

// ==========================================
// LUCIDE ICON INITIALIZER
// ==========================================
export function initIcons() {
  createIcons({
    icons: icons || allLucideIcons
  });
}

// ==========================================
// TOAST NOTIFICATION (Always on Top with z-[9999])
// ==========================================
export function showToast(message, type = 'info') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'fixed top-6 right-6 z-[9999] flex flex-col space-y-3 max-w-sm pointer-events-none';
    document.body.appendChild(container);
  }

  const icons = {
    success: 'check-circle-2',
    error: 'alert-circle',
    warning: 'clock',
    info: 'cpu'
  };

  const toastColors = {
    success: 'border-l-4 border-l-emerald-500 text-gray-800',
    error: 'border-l-4 border-l-red-500 text-gray-800',
    warning: 'border-l-4 border-l-amber-500 text-gray-800',
    info: 'border-l-4 border-l-[#301057] text-gray-800'
  };

  const toast = document.createElement('div');
  const iconName = icons[type] || icons.info;
  const iconColor = type === 'success' ? 'text-emerald-600' : type === 'error' ? 'text-red-600' : type === 'warning' ? 'text-amber-600' : 'text-[#301057]';

  toast.className = `pointer-events-auto flex items-center p-3.5 rounded-lg border border-gray-200 bg-white shadow-lg transition-all duration-200 transform translate-y-[-8px] opacity-0 ${toastColors[type] || toastColors.info}`;
  toast.innerHTML = `
    <div class="flex-shrink-0 mr-3">
      <i data-lucide="${iconName}" class="w-4 h-4 ${iconColor}"></i>
    </div>
    <div class="toast-message text-xs font-medium text-gray-800 flex-1 leading-relaxed"></div>
    <button class="ml-3 text-gray-400 hover:text-gray-600 transition-colors p-1" data-dismiss-parent aria-label="Tutup">
      <i data-lucide="x" class="w-3.5 h-3.5"></i>
    </button>
  `;

  toast.querySelector('.toast-message').textContent = message;
  container.appendChild(toast);
  initIcons();

  // Trigger animation
  requestAnimationFrame(() => {
    toast.classList.remove('translate-y-[-8px]', 'opacity-0');
  });

  // Auto remove after 3.5s
  setTimeout(() => {
    toast.classList.add('opacity-0', 'scale-95');
    setTimeout(() => toast.remove(), 200);
  }, 3500);
}

// ==========================================
// PROTOTYPE / DEMO DATA BANNER (SSOT-13 / OPS-07)
// ==========================================

/**
 * Returns the shared warning banner markup shown on pages that still render in-memory
 * mock data (Inventaris, Kas & Keuangan, Arsip) so the figures cannot be mistaken for
 * official records. Callers insert the returned HTML into the page main container.
 */
export function prototypeBanner() {
  return `
    <div class="rounded-xl border border-amber-500/50 bg-amber-950/40 p-3.5 flex items-start gap-3" role="note" data-prototype-banner>
      <i data-lucide="flask-conical" class="w-4 h-4 text-amber-300 flex-shrink-0 mt-0.5"></i>
      <p class="text-[11px] leading-relaxed text-amber-100">
        <span class="font-bold text-amber-300">Data Prototipe / Demo.</span>
        Seluruh angka dan catatan pada halaman ini adalah data contoh untuk pengembangan antarmuka
        dan <strong>bukan catatan resmi</strong> organisasi.
      </p>
    </div>
  `;
}

// ==========================================
// MODAL CONTROLLERS
// ==========================================
export function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    initIcons();
  }
}

export function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

// ==========================================
// NUMBER COUNTER ANIMATION
// ==========================================
export function animateCounters() {
  const counters = document.querySelectorAll('.stat-counter');
  counters.forEach(counter => {
    const rawTarget = counter.getAttribute('data-target');
    if (rawTarget === 'N/A' || isNaN(parseInt(rawTarget))) {
      counter.textContent = rawTarget;
      return;
    }
    const target = +rawTarget;
    const suffix = counter.getAttribute('data-suffix') || '';
    const duration = 1200; // ms
    const step = Math.ceil(target / (duration / 16));

    let count = 0;
    const updateCount = () => {
      count += step;
      if (count < target) {
        counter.textContent = count + suffix;
        requestAnimationFrame(updateCount);
      } else {
        counter.textContent = target + suffix;
      }
    };
    updateCount();
  });
}

// ==========================================
// THEME ENGINE
// ==========================================
export function initThemeEngine() {
  const html = document.documentElement;
  const savedTheme = localStorage.getItem('orion_theme') || 'dark';

  function applyTheme(theme) {
    if (theme === 'system') {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      html.classList.toggle('dark', prefersDark);
      html.classList.toggle('light', !prefersDark);
    } else if (theme === 'light') {
      html.classList.remove('dark');
      html.classList.add('light');
    } else {
      html.classList.add('dark');
      html.classList.remove('light');
    }
    localStorage.setItem('orion_theme', theme);
    updateThemeToggleUI(theme);
  }

  function updateThemeToggleUI(currentTheme) {
    const toggles = document.querySelectorAll('[data-theme-value]');
    toggles.forEach(btn => {
      const val = btn.getAttribute('data-theme-value');
      if (val === currentTheme) {
        btn.classList.add('bg-aiot-primary/20', 'text-aiot-lavender', 'border-aiot-primary/40');
        btn.classList.remove('text-slate-400');
      } else {
        btn.classList.remove('bg-aiot-primary/20', 'text-aiot-lavender', 'border-aiot-primary/40');
        btn.classList.add('text-slate-400');
      }
    });
  }

  // Bind click handlers to theme toggle buttons
  document.addEventListener('click', (e) => {
    const toggleBtn = e.target.closest('[data-theme-value]');
    if (toggleBtn) {
      const selectedTheme = toggleBtn.getAttribute('data-theme-value');
      applyTheme(selectedTheme);
    }
  });

  // Initial apply
  applyTheme(savedTheme);

  // Listen for OS theme change if on system mode
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (localStorage.getItem('orion_theme') === 'system') {
      applyTheme('system');
    }
  });
}

// ==========================================
// OFFICIAL LETTER NUMBER COMPUTATION
// ==========================================
export function computeOfficialLetterNumber(seq, categoryCode, dateStr = new Date()) {
  const d = new Date(dateStr);
  const monthRoman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][d.getMonth()] || 'VIII';
  const year = d.getFullYear() || 2026;
  const seqPadded = String(seq).padStart(3, '0');
  return `${seqPadded}/KSM-AIoT/FIK-UPNVJ/${categoryCode}/${monthRoman}/${year}`;
}

// ==========================================
// LATEX SOURCE GENERATOR
// ==========================================
export function generateLaTeXSource(letterData = {}) {
  const {
    noSurat = '001/KSM-AIoT/FIK-UPNVJ/U/VIII/2026',
    lampiran = '-',
    perihal = 'Undangan Kegiatan',
    tujuan = 'Dekan Fakultas Ilmu Komputer',
    lokasiTujuan = 'di Tempat',
    date = '28 Agustus 2026',
    signer = 'Dzulfikri Adjmal',
    signerRole = 'Ketua KSM AIoT',
    signerNIM = '2210511084'
  } = letterData;

  return `\\documentclass[12pt,a4paper]{article}
\\usepackage[utf8]{inputenc}
\\usepackage{geometry}
\\usepackage{graphicx}
\\usepackage{tabularx}
\\usepackage{setspace}
\\usepackage{mathptmx} % Standard Times New Roman for official Indonesian academic letters
\\geometry{top=2cm, bottom=2.5cm, left=2.5cm, right=2.5cm}

\\begin{document}

% --- KOP SURAT KSM AIoT UPNVJ ---
\\noindent
\\begin{tabularx}{\\textwidth}{@{}l X r@{}}
\\textbf{\\Large KELOMPOK STUDI MAHASISWA} & & \\textbf{\\Large UPNVJ} \\\\[2pt]
\\textbf{\\large ARTIFICIAL INTELLIGENCE OF THINGS (AIoT)} & & \\\\[2pt]
\\small Fakultas Ilmu Komputer, UPN "Veteran" Jakarta & & \\small Sekretariat FIK Lt. 3 \\\\[-4pt]
\\hline
\\hline
\\end{tabularx}

\\vspace{1.5em}

\\begin{flushleft}
\\begin{tabular}{@{}ll}
Nomor & : ${noSurat} \\\\
Lampiran & : ${lampiran} \\\\
Perihal & : \\textbf{${perihal}}
\\end{tabular}
\\end{flushleft}

\\vspace{1em}
\\noindent Kepada Yth.\\\\
\\textbf{${tujuan}}\\\\
${lokasiTujuan}

\\vspace{1.5em}
\\noindent Dengan hormat,\\\\
Sehubungan dengan pelaksanaan program kerja KSM AIoT UPN \\"Veteran\\" Jakarta, bersama surat ini kami sampaikan permohonan/undangan terkait agenda yang akan diselenggarakan.

\\vspace{2em}
\\begin{flushright}
Jakarta, ${date}\\\\
\\textbf{${signerRole}}\\\\
\\vspace{4em}
\\textbf{\\underline{${signer}}}\\\\
NIM. ${signerNIM}
\\end{flushright}

\\end{document}`;
}

// ==========================================
// AVATAR / IMAGE RESOLVER
// ==========================================

/**
 * Return a link that is safe for an href attribute: http(s) URLs as-is, scheme-less values
 * prefixed with https://, anything else (javascript:, data:, ...) replaced by '#'.
 */
export function safeLinkUrl(url) {
  const value = String(url || '').trim();
  if (!value) return '#';
  const scheme = value.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/);
  if (!scheme) return `https://${value}`;
  return ['http', 'https'].includes(scheme[1].toLowerCase()) ? value : '#';
}

export function resolveAvatarUrl(avatar, defaultSeed = 'orion') {
  const fallback = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(defaultSeed)}&backgroundColor=240d42`;
  if (!avatar || avatar === '-' || avatar === 'null' || avatar === 'undefined') {
    return fallback;
  }
  if (avatar.startsWith('http://') || avatar.startsWith('https://') || avatar.startsWith('data:image')) {
    return avatar;
  }
  let clean = avatar.replace(/^(\/|uploads\/)/, '');
  // Staged (unsaved) uploads are previewed from tmp/avatars/
  if (!clean.startsWith('avatars/') && !clean.startsWith('tmp/avatars/')) {
    clean = `avatars/${clean}`;
  }
  return apiUrl(API_ROUTES.upload(clean));
}

