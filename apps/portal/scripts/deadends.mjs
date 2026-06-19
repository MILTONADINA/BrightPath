/**
 * Dead-end navigation resolver (F-010).
 *
 * Extracts every static navigate()/<Link to=>/href= target across src and
 * resolves it against the registered route table (path:/rbacRoute()/
 * createRBACRoute() literals in src/routes/*.tsx, including nested children).
 * Prints the set of nav targets that resolve to NO registered route — i.e.
 * land on the 404 catch-all.
 *
 * Usage: node scripts/deadends.mjs   (run from apps/portal)
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const SRC = new URL('../src/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const ROUTES_DIR = join(SRC, 'routes');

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

function normalize(p) {
  if (!p.startsWith('/')) p = '/' + p;
  return (
    p
      .split('/')
      .map((seg) => (seg.startsWith(':') ? ':param' : seg))
      .join('/')
      .replace(/\/$/, '') || '/'
  );
}

// ---- 1. Build the registered-route set (absolute paths) -------------------
const routeFiles = readdirSync(ROUTES_DIR)
  .filter((f) => f.endsWith('.tsx') || f.endsWith('.ts'))
  .map((f) => join(ROUTES_DIR, f));

const registered = new Set();

// rbacRoute()/createRBACRoute() literals are always absolute single-segment
// routes.
const ABSOLUTE_PATTERNS = [
  /createRBACRoute\(\s*["'`]([^"'`]+)["'`]/g,
  /rbacRoute\(\s*["'`]([^"'`]+)["'`]/g,
];

// For react-router `{ path: "...", children: [{ path: "child" }] }` trees the
// children use RELATIVE segments joined onto the parent. We walk the file
// tracking brace depth and a parent stack: each `path:` literal joins onto the
// nearest enclosing parent path on the stack. Index routes (path:"") inherit
// the parent. Relative TOP-LEVEL parents (e.g. spread modules `path:"nurse"`
// mounted under the protected "/" parent) become absolute.
function collectNestedPaths(txt) {
  const found = [];
  const tokenRe = /([{}])|path:\s*["'`]([^"'`]*)["'`]/g;
  let m;
  let depth = 0;
  // stack of { depth, full } – the brace depth at which the parent's object opened
  const stack = [];
  while ((m = tokenRe.exec(txt))) {
    if (m[1] === '{') {
      depth++;
    } else if (m[1] === '}') {
      depth--;
      while (stack.length && stack[stack.length - 1].depth > depth) stack.pop();
    } else if (m[2] !== undefined) {
      const seg = m[2];
      const parent = stack.length ? stack[stack.length - 1].full : '';
      let full;
      if (seg === '') {
        full = parent || '/';
      } else if (seg.startsWith('/')) {
        full = seg;
      } else {
        // relative: join onto parent (parent may be '' for a top-level spread
        // module whose parent is the protected "/" route)
        full = `${parent.replace(/\/$/, '')}/${seg}`;
      }
      found.push(full);
      // register as a potential parent for deeper children inside THIS object
      stack.push({ depth, full });
    }
  }
  return found;
}

for (const file of routeFiles) {
  const txt = readFileSync(file, 'utf8');
  for (const re of ABSOLUTE_PATTERNS) {
    let m;
    while ((m = re.exec(txt))) {
      if (m[1]) registered.add(normalize(m[1]));
    }
  }
  for (const full of collectNestedPaths(txt)) registered.add(normalize(full));
}
const registeredNorm = new Set([...registered].map(normalize));

// ---- 2. Extract nav targets ------------------------------------------------
const allFiles = walk(SRC).filter(
  (f) => !/\.test\.|\.spec\.|\/tests\//.test(f.replace(/\\/g, '/')),
);
const NAV_PATTERNS = [
  /navigate\(\s*[`"']([^`"'${}]+)[`"']/g,
  /\bto=\{?\s*[`"']([^`"'${}]+)[`"']/g,
  /\bhref=\{?\s*[`"']([^`"'${}]+)[`"']/g,
  /navigate\(\s*`([^`]*)`/g,
];

const targets = new Map();
for (const file of allFiles) {
  const txt = readFileSync(file, 'utf8');
  for (const re of NAV_PATTERNS) {
    let m;
    while ((m = re.exec(txt))) {
      let raw = m[1];
      if (!raw) continue;
      raw = raw.replace(/\$\{[^}]*\}/g, ':param');
      if (!raw.startsWith('/')) continue;
      if (/^(https?:|mailto:|tel:|\/api\/|#)/.test(raw)) continue;
      raw = raw.split('?')[0].split('#')[0];
      const norm = normalize(raw);
      if (norm === '/') continue;
      const lineNo = txt.slice(0, m.index).split('\n').length;
      const rel = file.replace(SRC, 'src/').replace(/\\/g, '/');
      if (!targets.has(norm)) targets.set(norm, []);
      targets.get(norm).push(`${rel}:${lineNo}`);
    }
  }
}

// ---- 3. Resolve -----------------------------------------------------------
const dead = [];
for (const [norm, locs] of targets) {
  if (!registeredNorm.has(norm)) dead.push([norm, locs]);
}

dead.sort((a, b) => a[0].localeCompare(b[0]));
for (const [norm, locs] of dead) {
  console.log(`DEAD ${norm}\n   ${[...new Set(locs)].join('\n   ')}`);
}
console.log(
  `\nregistered routes: ${registeredNorm.size} | nav targets: ${targets.size} unique | DEAD targets (unique): ${dead.length}`,
);
