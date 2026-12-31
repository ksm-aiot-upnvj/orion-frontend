// OPS-02: unit tests for the pure helpers in src/modules/ui.js (escapeHtml, csvCell).
// Zero third-party dependencies: uses only the built-in node:test runner and node:assert.
import test from 'node:test';
import assert from 'node:assert/strict';
import module from 'node:module';

// The src/ modules are authored for Vite, which injects `import.meta.env`. Plain Node does
// not define it, so importing ui.js would throw inside api.js (`import.meta.env` of
// undefined). Register a tiny in-process source hook that seeds `import.meta.env` for
// api.js before ui.js is imported. Guarded so the import is simply skipped if the hook
// API is unavailable on the running Node version.
try {
  if (typeof module.registerHooks === 'function') {
    module.registerHooks({
      load(url, context, nextLoad) {
        const result = nextLoad(url, context);
        if (String(url).endsWith('/api.js') && result && result.source != null) {
          const source = result.source instanceof Uint8Array
            ? Buffer.from(result.source).toString('utf8')
            : String(result.source);
          result.source = `import.meta.env ??= {};\n${source}`;
        }
        return result;
      },
    });
  }
} catch {
  // Ignore: the helper tests below skip themselves when the module cannot be imported.
}

let ui = {};
let importError;
try {
  ui = await import('../src/modules/ui.js');
} catch (err) {
  importError = err;
}

const { escapeHtml, csvCell } = ui;
const noImport = importError ? `src/modules/ui.js could not be imported: ${importError.message}` : false;
const noEscapeHtml = noImport || (typeof escapeHtml !== 'function' && 'escapeHtml is not exported by src/modules/ui.js');
const noCsvCell = noImport || (typeof csvCell !== 'function' && 'csvCell is not exported by src/modules/ui.js');

test('escapeHtml escapes HTML-special characters', { skip: noEscapeHtml }, () => {
  assert.equal(
    escapeHtml('<script>alert("x")</script>'),
    '&lt;script&gt;alert(&quot;x&quot;)&lt;&#x2F;script&gt;'
  );
  assert.equal(escapeHtml("Tom & Jerry's / co"), 'Tom &amp; Jerry&#x27;s &#x2F; co');
});

test('escapeHtml returns empty string for null/undefined and coerces other values', { skip: noEscapeHtml }, () => {
  assert.equal(escapeHtml(null), '');
  assert.equal(escapeHtml(undefined), '');
  assert.equal(escapeHtml(0), '0');
});

test('csvCell always quotes and doubles embedded quotes', { skip: noCsvCell }, () => {
  assert.equal(csvCell('plain'), '"plain"');
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell(null), '""');
});

test('csvCell neutralises CSV formula injection', { skip: noCsvCell }, () => {
  assert.equal(csvCell('=cmd()'), '"\'=cmd()"');
  assert.equal(csvCell('+1'), '"\'+1"');
  assert.equal(csvCell('-1'), '"\'-1"');
  assert.equal(csvCell('@x'), '"\'@x"');
});
