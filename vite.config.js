import { defineConfig, loadEnv } from 'vite';
import { resolve } from 'path';

const BASE = '/orion/';
const PAGES = ['registration', 'profile', 'selection', 'members', 'inventory', 'finance', 'archive', 'log'];

/**
 * Clean page URLs for the dev and preview servers, mirroring nginx.conf:
 * /orion/<page> serves pages/<page>.html, and legacy /orion/pages/<page>[.html][/]
 * or trailing-slash URLs are 301-redirected to /orion/<page>.
 */
function cleanPageUrls() {
  const middleware = (req, res, next) => {
    const [path, query] = req.url.split('?');
    const qs = query ? `?${query}` : '';
    const legacy = path.match(/^\/orion\/pages\/([a-z-]+?)(\.html)?\/?$/);
    const trailing = path.match(/^\/orion\/([a-z-]+)\/$/);
    const redirectTo = legacy?.[1] ?? (trailing && PAGES.includes(trailing[1]) ? trailing[1] : null);
    if (redirectTo && PAGES.includes(redirectTo)) {
      res.statusCode = 301;
      res.setHeader('Location', `${BASE}${redirectTo}${qs}`);
      res.end();
      return;
    }
    const clean = path.match(/^\/orion\/([a-z-]+)$/);
    if (clean && PAGES.includes(clean[1])) {
      req.url = `${BASE}pages/${clean[1]}.html${qs}`;
    }
    next();
  };
  return {
    name: 'clean-page-urls',
    // Block bodies: a hook that returns a function is treated by Vite as a post-middleware hook
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig(({ command, mode }) => {
  // CFG-02 / SEC-06: a production build MUST carry an explicit API base URL. Without this
  // guard src/modules/api.js silently falls back to http://localhost:8000/orion/api/v1, so a
  // misconfigured image would ship a localhost target. Dev/preview (command === 'serve') are
  // exempt so local development still works without an .env file.
  if (command === 'build') {
    const fromFile = loadEnv(mode, process.cwd(), 'VITE_').VITE_API_BASE_URL;
    const apiBaseUrl = String(process.env.VITE_API_BASE_URL ?? fromFile ?? '').trim();
    if (!apiBaseUrl) {
      throw new Error(
        '[CFG-02/SEC-06] VITE_API_BASE_URL is required for production builds.\n' +
          '  Set it to the backend API base URL, e.g. an absolute URL\n' +
          '  (https://api.example.com/orion/api/v1) or a same-origin path (/orion/api/v1).\n' +
          '  A build without it would silently target http://localhost:8000/orion/api/v1.'
      );
    }
  }

  return {
    base: BASE,
    appType: 'mpa',
    plugins: [cleanPageUrls()],
    server: {
      port: 3000,
      open: true,
      // SEC-21: explicit allow-list instead of `true`, which disables Vite's DNS-rebinding
      // protection for every Host header. Add extra dev hostnames here if ever needed.
      allowedHosts: ['localhost', '127.0.0.1']
    },
    build: {
      rollupOptions: {
        input: {
          main: resolve(__dirname, 'index.html'),
          ...Object.fromEntries(PAGES.map((page) => [page, resolve(__dirname, `pages/${page}.html`)]))
        }
      }
    }
  };
})
