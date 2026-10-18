#!/usr/bin/env node
/**
 * Portal self-mock guard.
 *
 * A test that does
 *
 *     vi.mock('@/pages/platform/InvoiceManagement', () => ({ default: () => <div/> }));
 *     import InvoiceManagement from '@/pages/platform/InvoiceManagement';
 *
 * never renders the page. The default export — the component under test — has
 * been replaced by a stub the test itself wrote, so every assertion below it
 * describes that stub. The suite stays green no matter what the real page does,
 * including failing to import at all. Eight portal page suites had exactly this
 * shape, several justified by a comment claiming a source bug that did not exist
 * (InvoiceManagement's "useSubscriptionBilling referenced but not imported" was
 * false; the page imports it).
 *
 * The rule enforced here: within one test file, a `vi.mock(<spec>)` whose factory
 * never calls `vi.importActual` may not stub the default export of a first-party
 * module that the same file default-imports.
 *
 *   - `vi.importActual` is exempt: a spread-the-real-module mock still runs real
 *     code. That is how these files legitimately patch `react-router-dom`.
 *   - Bare package specifiers are exempt: stubbing `sonner` or `date-fns` is
 *     ordinary dependency isolation.
 *   - Named and namespace imports are exempt: `import * as api from '@/lib/api/x'`
 *     alongside `vi.mock('@/lib/api/x')` is the standard collaborator-mock idiom
 *     (76 portal suites use it) — the subject under test is still real code.
 *     A namespace import is only flagged when the factory stubs `default:`,
 *     which is the same self-mock wearing a different import clause.
 *
 * Usage: node scripts/check-portal-self-mocks.mjs [--json]
 * Exit 0 when clean, 1 when any violation is found or the scan cannot run.
 */
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORTAL_SRC = path.join(REPO_ROOT, 'apps', 'portal', 'src');
// Rooted at src/, not src/tests/: the portal also carries colocated suites under
// hooks/ and lib/, and a guard that cannot see them is a hole by construction.
const SCAN_ROOT = PORTAL_SRC;
const RESOLVE_EXTS = ['.tsx', '.ts', '.jsx', '.js', '.mts', '.mjs'];

/** Recursively collect *.test.tsx / *.test.ts under a directory. */
export function collectTestFiles(dir) {
  const out = [];
  const walk = (d) => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.test\.(tsx|ts)$/.test(entry.name)) out.push(full);
    }
  };
  walk(dir);
  return out.sort();
}

/**
 * Walk forward from the '(' at `open` and return the index of its matching ')',
 * skipping string literals, template literals, and comments so a paren or quote
 * inside them cannot desynchronise the counter.
 */
function matchParen(src, open) {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') {
      const nl = src.indexOf('\n', i);
      if (nl === -1) return -1;
      i = nl;
      continue;
    }
    if (c === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      if (end === -1) return -1;
      i = end + 1;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      let closed = false;
      for (let j = i + 1; j < src.length; j++) {
        if (src[j] === '\\') { j++; continue; }
        if (src[j] === c) { i = j; closed = true; break; }
      }
      if (!closed) return -1;
      continue;
    }
    if (c === '(') depth++;
    else if (c === ')') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** Every `vi.mock(...)` / `vi.doMock(...)` call in `src`, with its full text. */
export function findMockCalls(src) {
  const calls = [];
  const re = /\bvi\s*\.\s*(?:mock|doMock)\s*\(\s*(['"])([^'"]+)\1/g;
  let m;
  while ((m = re.exec(src)) !== null) {
    const open = src.indexOf('(', m.index);
    const close = matchParen(src, open);
    if (close === -1) continue;
    calls.push({
      specifier: m[2],
      body: src.slice(open, close + 1),
      line: src.slice(0, m.index).split('\n').length,
    });
    re.lastIndex = close;
  }
  return calls;
}

/**
 * Top-level static imports, each tagged with its binding kind. Type-only imports
 * are dropped: they are erased at compile time and bind nothing at runtime.
 */
export function findStaticImports(src) {
  const imports = [];
  const withClause = /^[ \t]*import\s+([\s\S]*?)\s+from\s*(['"])([^'"]+)\2/gm;
  let m;
  while ((m = withClause.exec(src)) !== null) {
    let clause = m[1].trim();
    if (/^type\b/.test(clause)) continue;
    let kind;
    if (/^\*\s+as\s/.test(clause)) kind = 'namespace';
    else if (/^\{/.test(clause)) kind = 'named';
    else kind = 'default'; // `X from`, or `X, { a } from`
    imports.push({ specifier: m[3], kind });
  }
  const sideEffect = /^[ \t]*import\s*(['"])([^'"]+)\1/gm;
  while ((m = sideEffect.exec(src)) !== null) {
    imports.push({ specifier: m[2], kind: 'side-effect' });
  }
  return imports;
}

/** Resolve a portal specifier to an on-disk source file, or null if not ours. */
export function resolveFirstParty(specifier, fromFile) {
  let base;
  if (specifier.startsWith('@/')) base = path.join(PORTAL_SRC, specifier.slice(2));
  else if (specifier.startsWith('./') || specifier.startsWith('../')) {
    base = path.resolve(path.dirname(fromFile), specifier);
  } else return null; // bare package specifier — third-party, not ours
  for (const ext of ['', ...RESOLVE_EXTS]) {
    const candidate = base + ext;
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  for (const ext of RESOLVE_EXTS) {
    const candidate = path.join(base, `index${ext}`);
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

/** True when a mock factory replaces the module's default export. */
function stubsDefaultExport(factoryBody) {
  return /(^|[^A-Za-z0-9_$])default\s*:/.test(factoryBody);
}

/** Violations in one already-read test file. */
export function analyzeSource(src, file) {
  const imports = findStaticImports(src).filter(
    (i) => i.kind === 'default' || i.kind === 'namespace',
  );
  const resolved = imports.map((i) => ({ ...i, target: resolveFirstParty(i.specifier, file) }));
  const violations = [];
  for (const call of findMockCalls(src)) {
    if (/\bimportActual\b/.test(call.body)) continue;
    const mockTarget = resolveFirstParty(call.specifier, file);
    if (!mockTarget) continue; // third-party dependency mock — allowed
    const binding = resolved.find(
      (i) => i.specifier === call.specifier || (i.target && i.target === mockTarget),
    );
    if (!binding) continue;
    // A namespace import only self-mocks when the factory stubs `default:`;
    // otherwise it is the ordinary collaborator-mock idiom.
    if (binding.kind === 'namespace' && !stubsDefaultExport(call.body)) continue;
    violations.push({
      file,
      line: call.line,
      specifier: call.specifier,
      importKind: binding.kind,
      target: path.relative(REPO_ROOT, mockTarget),
    });
  }
  return violations;
}

export function scan(scanRoot = SCAN_ROOT) {
  const files = collectTestFiles(scanRoot);
  const violations = [];
  for (const file of files) {
    violations.push(...analyzeSource(readFileSync(file, 'utf8'), file));
  }
  return { scanned: files.length, violations };
}

function main() {
  const json = process.argv.includes('--json');
  if (!existsSync(SCAN_ROOT)) {
    console.error(`FAIL: portal source root not found at ${SCAN_ROOT}`);
    process.exit(1);
  }
  const { scanned, violations } = scan();
  if (json) {
    console.log(JSON.stringify({ scanned, violations }, null, 2));
    process.exit(violations.length > 0 ? 1 : 0);
  }
  console.log(`portal test files scanned: ${scanned}`);
  if (scanned === 0) {
    console.error('FAIL: scanned 0 portal test files — the scan itself is broken.');
    process.exit(1);
  }
  if (violations.length > 0) {
    console.error(
      `FAIL: ${violations.length} self-mock(s) across ${scanned} portal test files.\n` +
        'A test may not vi.mock the module it imports as the subject under test —\n' +
        'it then asserts on its own stub and never renders the real code. Delete the\n' +
        'self-mock and render the real module; keep the dependency mocks around it.',
    );
    for (const v of violations) {
      console.error(
        `  ${path.relative(REPO_ROOT, v.file)}:${v.line} mocks '${v.specifier}' ` +
          `(${v.importKind} import) -> ${v.target}`,
      );
    }
    process.exit(1);
  }
  console.log(`PASS: no self-mocks in ${scanned} portal test files.`);
  process.exit(0);
}

const invokedDirectly =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) main();

export { REPO_ROOT, PORTAL_SRC, SCAN_ROOT };
