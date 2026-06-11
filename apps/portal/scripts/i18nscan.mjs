/**
 * i18n key-resolution scanner (F-025).
 *
 * Extracts every static t("...") / i18nKey="..." literal across src and checks
 * it resolves against the English catalogs, honouring i18next namespace rules:
 *   - "ns:key.path"  -> look up key.path in namespace ns
 *   - "key.path"     -> look up key.path in the default namespace (common)
 * Dynamic keys (containing template interpolation or concatenation) are skipped.
 * Prints the set of literal keys that do NOT resolve.
 *
 * Usage: node scripts/i18nscan.mjs   (run from apps/portal)
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const ROOT = new URL('../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const SRC = join(ROOT, 'src');
const LANG = join(SRC, 'i18n', 'languages', 'en');
const DEFAULT_NS = 'common';
const NAMESPACES = ['common', 'onboarding', 'payments', 'errors', 'pages'];

const catalogs = {};
for (const ns of NAMESPACES) {
  try {
    catalogs[ns] = JSON.parse(readFileSync(join(LANG, `${ns}.json`), 'utf8'));
  } catch {
    catalogs[ns] = {};
  }
}

function resolveKey(ns, path) {
  let node = catalogs[ns];
  for (const seg of path.split('.')) {
    if (node && typeof node === 'object' && seg in node) node = node[seg];
    else return false;
  }
  return typeof node === 'string';
}

function keyExists(rawKey, fileDefaultNs) {
  let ns = fileDefaultNs || DEFAULT_NS;
  let key = rawKey;
  if (rawKey.includes(':')) {
    const i = rawKey.indexOf(':');
    ns = rawKey.slice(0, i);
    key = rawKey.slice(i + 1);
  }
  if (!NAMESPACES.includes(ns)) return false;
  if (resolveKey(ns, key)) return true;
  // fallbackNS: 'common' — a non-prefixed key not found in the component's ns
  // falls back to the shared common catalog (mirrors runtime t() resolution).
  if (!rawKey.includes(':') && ns !== DEFAULT_NS) return resolveKey(DEFAULT_NS, key);
  return false;
}

function walk(dir) {
  const out = [];
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    const s = statSync(p);
    if (s.isDirectory()) out.push(...walk(p));
    else if (['.ts', '.tsx'].includes(extname(p))) out.push(p);
  }
  return out;
}

const files = walk(SRC).filter(
  (f) => !/\.test\.|\.spec\.|\/tests\/|\/i18n\//.test(f.replace(/\\/g, '/')),
);

const KEY_PATTERNS = [
  /\bt\(\s*["']([^"'${}]+)["']/g,
  /i18nKey=["']([^"'${}]+)["']/g,
];

const unresolved = new Map();
for (const file of files) {
  const txt = readFileSync(file, 'utf8');
  // detect the component's declared default namespace, e.g. useTranslation('payments')
  const nsMatch = txt.match(/useTranslation\(\s*["']([a-z]+)["']/);
  const fileDefaultNs = nsMatch && NAMESPACES.includes(nsMatch[1]) ? nsMatch[1] : DEFAULT_NS;
  for (const re of KEY_PATTERNS) {
    let match;
    while ((match = re.exec(txt))) {
      const key = match[1];
      if (!key || /\s/.test(key) || !/[a-zA-Z]/.test(key)) continue;
      // only treat as a key if it looks like a dotted/namespaced id, not free text
      if (
        !/^[a-zA-Z0-9_]+([.:][a-zA-Z0-9_]+)+$/.test(key) &&
        !/^[a-zA-Z0-9_]+$/.test(key)
      )
        continue;
      if (!keyExists(key, fileDefaultNs)) {
        const lineNo = txt.slice(0, match.index).split('\n').length;
        if (!unresolved.has(key)) unresolved.set(key, []);
        unresolved
          .get(key)
          .push(`${file.replace(SRC, 'src').replace(/\\/g, '/')}:${lineNo}`);
      }
    }
  }
}

const sorted = [...unresolved.entries()].sort((a, b) => a[0].localeCompare(b[0]));
for (const [key, locs] of sorted) {
  console.log(`MISS ${key}\n   ${[...new Set(locs)].slice(0, 4).join('\n   ')}`);
}
console.log(`\nUNRESOLVED keys: ${unresolved.size}`);
