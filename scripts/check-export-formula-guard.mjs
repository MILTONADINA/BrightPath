#!/usr/bin/env node
// Spec clause: INV-SEC-111 (no export cell can start a spreadsheet formula).
//
// Pure source scan, no network. Every non-test source file under backend/src,
// apps/portal/src and apps/flutter/lib that PRODUCES a spreadsheet or CSV file must
// import the formula-injection guard, or import a module that imports it, or be listed
// in scripts/export-formula-guard-exceptions.json with a reason. The exception list is
// shrink-only: its ceiling is MAX_EXCEPTIONS below, and an entry whose file is no longer
// an unguarded producer is stale and must be removed.
//
// A file is a producer when its code (comments removed) does any of:
//   content-type  sets a text/csv or OOXML spreadsheet content type
//                 (`type: 'text/csv'`, `mimeType:`, a `Content-Type` header, the last
//                 argument of a download call, a `data:text/csv` URI);
//   filename      builds a `.csv` / `.xlsx` file name: a string or template literal with
//                 no whitespace, comma or slash whose text ends in `.csv`/`.xlsx`, or a
//                 `filename=` disposition. Literals containing `/` are repository paths
//                 that are read (PRODUCT_REQUIREMENT_REGISTER.csv), not produced names;
//   writer        calls a spreadsheet/CSV writer: ExcelJS (`new Workbook`, `addRow`,
//                 `xlsx.write*`), SheetJS (`XLSX.write*`, `*_to_sheet`), PapaParse
//                 `unparse`, csv-stringify, Dart `ListToCsvConverter` / `Excel.createExcel`,
//                 or a hand-rolled writer (cells joined with ',' and rows with a newline,
//                 or a template literal that is only comma-separated holes: `${a},${b},${c}`).
//
// A file is guarded when it imports a guard symbol from a guard module, or imports any
// module that does (one hop).
//
// `--selftest` (INV-VERIFY-001) classifies hostile producers and exception lists through the
// real `check()` on a temporary tree before the real tree is read.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const EXCEPTIONS_FILE = 'scripts/export-formula-guard-exceptions.json';
/** Ceiling of the exception list. It may only fall (INV-SEC-111). */
export const MAX_EXCEPTIONS = 4;

export const ROOTS = ['backend/src', 'apps/portal/src', 'apps/flutter/lib'];

/** Guard modules and the symbols that are the guard. A Dart guard does not exist yet. */
export const GUARDS = [
  { module: 'backend/src/export/spreadsheet-injection.util.ts', symbols: ['neutralizeSpreadsheetValue'] },
  { module: 'backend/src/common/graph-provider-data-exchange-policy-helper.ts', symbols: ['neutralizeExportCell'] },
  { module: 'apps/portal/src/lib/spreadsheet-safe.ts', symbols: ['neutralizeSpreadsheetValue', 'neutralizeSpreadsheetRow'] },
  { module: 'apps/portal/src/lib/csv/serializeCsv.ts', symbols: ['buildCsv', 'serializeCsvRows', 'encodeCsvCell'] },
];

const TEST_FILE = /(?:\.(?:spec|test)\.tsx?$|\.d\.ts$|_test\.dart$|\.g\.dart$|\.freezed\.dart$|\.mocks\.dart$)/;
const TEST_DIR = /(?:^|\/)(?:__tests__|__mocks__|tests?|test-utils)\//;

export function isScannedSource(rel) {
  if (!/\.(?:tsx?|dart)$/.test(rel)) return false;
  return !TEST_FILE.test(rel) && !TEST_DIR.test(rel);
}

/**
 * Remove comments while keeping string literals. Returns the code and the static text of
 * every string literal (template holes become `\u0000`).
 */
export function tokenize(src, { dart = false } = {}) {
  let code = '';
  const literals = [];
  let i = 0;
  const n = src.length;
  let lastSig = '';
  const regexAllowed = () => !dart && (lastSig === '' || /[(,=:[!&|?{};+\-*%<>~^]/.test(lastSig) || /\b(?:return|typeof|case|in|of)$/.test(code.trimEnd()));

  function readQuoted(quote, triple) {
    const start = i;
    let text = '';
    i += triple ? 3 : 1;
    while (i < n) {
      if (triple ? src.startsWith(quote.repeat(3), i) : src[i] === quote) { i += triple ? 3 : 1; break; }
      if (src[i] === '\\') { text += src.slice(i, i + 2); i += 2; continue; }
      if (dart && src[i] === '$' && src[i + 1] === '{') { text += '\u0000'; i = skipBraces(i + 2); continue; }
      if (!triple && src[i] === '\n') break;
      text += src[i]; i++;
    }
    literals.push(text);
    code += src.slice(start, i);
  }
  function readTemplate() {
    const start = i;
    let text = '';
    i++;
    while (i < n && src[i] !== '`') {
      if (src[i] === '\\') { text += src.slice(i, i + 2); i += 2; continue; }
      if (src[i] === '$' && src[i + 1] === '{') { text += '\u0000'; i = skipBraces(i + 2); continue; }
      text += src[i]; i++;
    }
    i++;
    literals.push(text);
    code += src.slice(start, i);
  }
  // Skip a `${ ... }` hole; nested literals inside it are recorded too.
  function skipBraces(from) {
    const saved = code;
    let depth = 0;
    i = from;
    while (i < n) {
      const c = src[i];
      if (c === '}' && depth === 0) { i++; break; }
      if (c === '{') depth++;
      if (c === '}') depth--;
      if (c === '`' && !dart) { readTemplate(); continue; }
      if (c === '"' || c === "'") { readQuoted(c, dart && src.startsWith(c.repeat(3), i)); continue; }
      code += c; i++;
    }
    code = saved; // the caller copies the raw literal (holes included) into code
    return i;
  }
  while (i < n) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      const stop = end < 0 ? n : end + 2;
      code += src.slice(i, stop).replace(/[^\n]/g, ' ');
      i = stop; continue;
    }
    if (c === '`' && !dart) { readTemplate(); lastSig = '`'; continue; }
    if (c === '"' || c === "'") {
      const triple = dart && src.startsWith(c.repeat(3), i);
      if (dart && code.endsWith('r')) { // Dart raw string: no escapes, no interpolation
        const q = triple ? c.repeat(3) : c;
        const end = src.indexOf(q, i + q.length);
        const stop = end < 0 ? n : end + q.length;
        literals.push(src.slice(i + q.length, stop - q.length));
        code += src.slice(i, stop); i = stop; lastSig = c; continue;
      }
      readQuoted(c, triple); lastSig = c; continue;
    }
    if (c === '/' && regexAllowed()) {
      const start = i;
      i++;
      let inClass = false;
      while (i < n && src[i] !== '\n') {
        if (src[i] === '\\') { i += 2; continue; }
        if (src[i] === '[') inClass = true;
        else if (src[i] === ']') inClass = false;
        else if (src[i] === '/' && !inClass) { i++; break; }
        i++;
      }
      while (i < n && /[a-z]/i.test(src[i])) i++;
      code += src.slice(start, i).replace(/['"`]/g, ' ');
      lastSig = '/'; continue;
    }
    code += c;
    if (!/\s/.test(c)) lastSig = c;
    i++;
  }
  return { code, literals };
}

const LIT_CT = String.raw`['"\`](?:text/csv|application/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet)`;
const CONTENT_TYPE = [
  new RegExp(String.raw`\b(?:type|mimeType|mime|contentType|content_type|ContentType)\s*[:=]\s*${LIT_CT}`),
  new RegExp(String.raw`['"]Content-Type['"]\s*[:,]\s*${LIT_CT}`, 'i'),
  new RegExp(String.raw`,\s*${LIT_CT}[^'"\`]*['"\`]\s*,?\s*\)`),
  /data:text\/csv/,
  /\bContentType\(\s*['"]text['"]\s*,\s*['"]csv['"]/,
  /\bMediaType\(\s*['"]text['"]\s*,\s*['"]csv['"]/,
];
const WRITER = [
  /\bnew\s+(?:ExcelJS\.)?Workbook\s*\(/,
  /\.addRows?\s*\(/,
  /\.xlsx\.write(?:Buffer|File)?\s*\(/,
  /\bXLSX\.(?:write|writeFile|utils)\b/,
  /\b(?:json_to_sheet|aoa_to_sheet|sheet_to_csv)\b/,
  /\b(?:Papa\.)?unparse\s*\(/,
  /from\s+['"]csv-stringify/,
  /\bListToCsvConverter\b/,
  /\bExcel\.createExcel\b/,
  /['"]package:(?:csv|excel)\//,
];
const JOIN_CELLS = /\.join\(\s*(['"`]),\1\s*\)/;
// RFC 4180 rows: cells joined with ',' anywhere plus rows joined with '\r\n' anywhere.
const JOIN_CRLF = /\.join\(\s*(['"`])\\r\\n\1\s*\)/;
// A bare '\n' row join counts only in the same chain as the cell join,
// `rows.map((r) => r.join(',')).join('\n')`: matched anywhere in a file it would admit every
// comma list beside newline text (Prometheus metrics, header policy, markdown reports).
const JOIN_CSV = /\.join\(\s*(['"`]),\1\s*\)[\s)]*\.join\(\s*(['"`])(?:\\r)?\\n\2\s*\)/;
// A template literal that is nothing but three or more holes separated by commas: a CSV row.
const TEMPLATE_ROW = /^\u0000(?:,\u0000){2,}$/;
const FILENAME_LIT = /^[^\s,/\\'"`]*[^\s,/\\.'"`]\.(?:csv|xlsx)$/i;
const DISPOSITION = /filename\*?=\s*"?[^"'`;\s]*\.(?:csv|xlsx)/i;

/** Which producer signals a source file shows (empty when it produces no spreadsheet). */
export function producerSignals(src, { dart = false } = {}) {
  const { code, literals } = tokenize(src, { dart });
  const signals = [];
  if (CONTENT_TYPE.some((re) => re.test(code))) signals.push('content-type');
  if (literals.some((l) => FILENAME_LIT.test(l.replace(/\u0000/g, 'x')) || DISPOSITION.test(l))) signals.push('filename');
  if (
    WRITER.some((re) => re.test(code))
    || JOIN_CSV.test(code)
    || (JOIN_CELLS.test(code) && JOIN_CRLF.test(code))
    || literals.some((l) => TEMPLATE_ROW.test(l))
  ) signals.push('writer');
  return signals;
}

const TS_IMPORT = /\b(?:import|export)\s+(?:type\s+)?([^'";]*?)\s*from\s*['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)|\bimport\s+['"]([^'"]+)['"]/g;
const DART_IMPORT = /\b(?:import|export)\s+['"]([^'"]+)['"]([^;]*);/g;

/** Imports of a file as { spec, clause } (clause: the imported names text, '*' when all). */
export function importsOf(src, { dart = false } = {}) {
  const { code } = tokenize(src, { dart });
  const out = [];
  if (dart) {
    for (const m of code.matchAll(DART_IMPORT)) out.push({ spec: m[1], clause: /\bshow\b/.test(m[2]) ? m[2] : '*' });
    return out;
  }
  for (const m of code.matchAll(TS_IMPORT)) {
    if (m[2]) out.push({ spec: m[2], clause: /^\*\s+as\b/.test(m[1].trim()) ? '*' : m[1] });
    else out.push({ spec: m[3] ?? m[4], clause: '*' });
  }
  return out;
}

function dartPackageName(root) {
  const pubspec = join(root, 'apps/flutter/pubspec.yaml');
  if (!existsSync(pubspec)) return null;
  return readFileSync(pubspec, 'utf8').match(/^name:\s*(\S+)/m)?.[1] ?? null;
}

/** Resolve an import specifier to a repo-relative path, or null when outside the scan. */
export function resolveImport(root, fromRel, spec, dartPkg) {
  let base;
  if (fromRel.endsWith('.dart')) {
    if (dartPkg && spec.startsWith(`package:${dartPkg}/`)) base = join(root, 'apps/flutter/lib', spec.slice(dartPkg.length + 9));
    else if (!/^[a-z]+:/.test(spec)) base = resolve(root, dirname(fromRel), spec);
    else return null;
    return existsSync(base) ? relative(root, base).split(sep).join('/') : null;
  }
  if (spec.startsWith('@/') && fromRel.startsWith('apps/portal/src/')) base = join(root, 'apps/portal/src', spec.slice(2));
  else if (spec.startsWith('.')) base = resolve(root, dirname(fromRel), spec);
  else return null;
  base = base.replace(/\.js$/, '');
  for (const ext of ['', '.ts', '.tsx', '/index.ts', '/index.tsx']) {
    const p = base + ext;
    if (existsSync(p) && statSync(p).isFile()) return relative(root, p).split(sep).join('/');
  }
  return null;
}

function walk(root, dir, out) {
  const abs = join(root, dir);
  if (!existsSync(abs)) return out;
  for (const entry of readdirSync(abs, { withFileTypes: true })) {
    const rel = `${dir}/${entry.name}`;
    if (entry.isDirectory()) { if (entry.name !== 'node_modules') walk(root, rel, out); }
    else if (isScannedSource(rel)) out.push(rel);
  }
  return out;
}

function importsGuard(root, rel, src, guards, dartPkg) {
  return importsOf(src, { dart: rel.endsWith('.dart') }).some(({ spec, clause }) => {
    const target = resolveImport(root, rel, spec, dartPkg);
    const guard = guards.find((g) => g.module === target);
    return Boolean(guard) && (clause === '*' || guard.symbols.some((s) => new RegExp(`\\b${s}\\b`).test(clause)));
  });
}

/** Scan a tree; returns producers with their guard status. */
export function scan(root = REPO_ROOT, { roots = ROOTS, guards = GUARDS, minFilesPerRoot = 1 } = {}) {
  const dartPkg = dartPackageName(root);
  // Each root proves its own non-empty corpus before its files join the scan
  // (INV-VERIFY-002): a missing or renamed tree must fail, never hide behind
  // a healthy sibling's count.
  const files = [];
  const floorFailures = [];
  for (const scanRoot of roots) {
    const rootFiles = walk(root, scanRoot, []);
    if (rootFiles.length < minFilesPerRoot) {
      floorFailures.push(`scanned only ${rootFiles.length} source files under ${scanRoot} (floor ${minFilesPerRoot})`);
    }
    files.push(...rootFiles);
  }
  const cache = new Map();
  const source = (rel) => {
    if (!cache.has(rel)) cache.set(rel, readFileSync(join(root, rel), 'utf8'));
    return cache.get(rel);
  };
  const direct = (rel) => guards.some((g) => g.module === rel) || importsGuard(root, rel, source(rel), guards, dartPkg);
  const producers = [];
  for (const rel of files) {
    const dart = rel.endsWith('.dart');
    const signals = producerSignals(source(rel), { dart });
    if (signals.length === 0) continue;
    const guarded = direct(rel) || importsOf(source(rel), { dart }).some(({ spec }) => {
      const target = resolveImport(root, rel, spec, dartPkg);
      // A guard module itself counts only through its guard symbols (importsGuard above).
      if (target === null || guards.some((g) => g.module === target) || !isScannedSource(target)) return false;
      return direct(target);
    });
    producers.push({ path: rel, signals, guarded });
  }
  return { scanned: files.length, producers, floorFailures };
}

/** Parse and validate the exception list; returns { entries, errors }. */
export function readExceptions(text, maxEntries = MAX_EXCEPTIONS) {
  const errors = [];
  let parsed;
  try { parsed = JSON.parse(text); } catch (e) { return { entries: [], errors: [`exception file is not JSON: ${e.message}`] }; }
  const entries = Array.isArray(parsed?.entries) ? parsed.entries : null;
  if (!entries) return { entries: [], errors: ['exception file must hold an "entries" array'] };
  const seen = new Set();
  for (const e of entries) {
    if (typeof e?.path !== 'string' || e.path.trim() === '') errors.push('an exception entry has no path');
    else if (seen.has(e.path)) errors.push(`duplicate exception entry: ${e.path}`);
    else seen.add(e.path);
    if (typeof e?.reason !== 'string' || e.reason.trim().length < 10) errors.push(`exception entry without a reason: ${e?.path ?? '<no path>'}`);
  }
  if (entries.length > maxEntries) errors.push(`exception list has ${entries.length} entries; the shrink-only ceiling is ${maxEntries}`);
  return { entries, errors };
}

/** Full verdict over a tree: list of error strings (empty = pass). */
export function check(root = REPO_ROOT, opts = {}) {
  const { producers, scanned, floorFailures } = scan(root, opts);
  const exFile = join(root, opts.exceptionsFile ?? EXCEPTIONS_FILE);
  const { entries, errors } = existsSync(exFile)
    ? readExceptions(readFileSync(exFile, 'utf8'), opts.maxExceptions ?? MAX_EXCEPTIONS)
    : { entries: [], errors: [] };
  errors.unshift(...floorFailures);
  const excepted = new Set(entries.map((e) => e.path));
  const unguarded = producers.filter((p) => !p.guarded);
  for (const p of unguarded) {
    if (!excepted.has(p.path)) errors.push(`unguarded spreadsheet/CSV producer (${p.signals.join(', ')}): ${p.path}`);
  }
  const unguardedPaths = new Set(unguarded.map((p) => p.path));
  for (const path of excepted) {
    if (!unguardedPaths.has(path)) errors.push(`stale exception (not an unguarded producer; remove it): ${path}`);
  }
  return { errors, producers, scanned };
}

const SELFTEST_GUARD = `export function neutralizeSpreadsheetValue(v: unknown): unknown { return v; }\n`;
const SELFTEST_HOSTILE = `export function exportRows(rows: string[][]): void {
  const csv = rows.map((r) => r.join(',')).join('\\n');
  save(new Blob([csv], { type: 'text/csv' }), 'report.csv');
}
`;
const SELFTEST_GUARDED = `import { neutralizeSpreadsheetValue } from '../lib/spreadsheet-safe';\n${SELFTEST_HOSTILE}`;
const SELFTEST_RELAY = `import { neutralizeSpreadsheetValue } from '../lib/spreadsheet-safe';\nexport const cell = neutralizeSpreadsheetValue;\n`;
const SELFTEST_ONE_HOP = `import { cell } from './relay';\n${SELFTEST_HOSTILE}`;
const SELFTEST_TWO_HOP_RELAY = `import { cell } from './relay';\nexport const cell2 = cell;\n`;
const SELFTEST_TWO_HOP = `import { cell2 } from './relay2';\n${SELFTEST_HOSTILE}`;
const SELFTEST_GUARDS = [{ module: 'apps/portal/src/lib/spreadsheet-safe.ts', symbols: ['neutralizeSpreadsheetValue'] }];

function selftestErrors(files, exceptions, opts = {}) {
  const root = mkdtempSync(join(tmpdir(), 'export-guard-selftest-'));
  try {
    const all = { 'apps/portal/src/lib/spreadsheet-safe.ts': SELFTEST_GUARD, ...files };
    for (const [rel, text] of Object.entries(all)) {
      mkdirSync(dirname(join(root, rel)), { recursive: true });
      writeFileSync(join(root, rel), text);
    }
    if (exceptions) {
      mkdirSync(join(root, 'scripts'), { recursive: true });
      writeFileSync(join(root, EXCEPTIONS_FILE), JSON.stringify({ entries: exceptions }));
    }
    return check(root, { roots: ['apps/portal/src'], guards: SELFTEST_GUARDS, ...opts }).errors;
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

/** Hostile cases: each must be classified as the real gate would (INV-VERIFY-001). */
export function selftest() {
  const failures = [];
  const expect = (name, ok) => {
    selftest.cases = (selftest.cases ?? 0) + 1;
    if (!ok) failures.push(name);
  };
  selftest.cases = 0;
  const only = (errors, re) => errors.length === 1 && re.test(errors[0]);
  const reason = 'admitted until the shared guard covers this producer';
  expect('a CSV producer without the guard is refused',
    only(selftestErrors({ 'apps/portal/src/x/Hostile.ts': SELFTEST_HOSTILE }), /unguarded spreadsheet\/CSV producer .*Hostile\.ts/));
  expect('a producer importing the guard passes',
    selftestErrors({ 'apps/portal/src/x/Guarded.ts': SELFTEST_GUARDED }).length === 0);
  expect('a producer importing a module that imports the guard passes (one hop)',
    selftestErrors({ 'apps/portal/src/x/relay.ts': SELFTEST_RELAY, 'apps/portal/src/x/OneHop.ts': SELFTEST_ONE_HOP }).length === 0);
  expect('two hops do not count',
    only(selftestErrors({
      'apps/portal/src/x/relay.ts': SELFTEST_RELAY,
      'apps/portal/src/x/relay2.ts': SELFTEST_TWO_HOP_RELAY,
      'apps/portal/src/x/TwoHop.ts': SELFTEST_TWO_HOP,
    }), /unguarded .*TwoHop\.ts/));
  expect('an exception with a reason admits the producer',
    selftestErrors({ 'apps/portal/src/x/Hostile.ts': SELFTEST_HOSTILE }, [{ path: 'apps/portal/src/x/Hostile.ts', reason }]).length === 0);
  expect('an exception without a reason is refused',
    selftestErrors({ 'apps/portal/src/x/Hostile.ts': SELFTEST_HOSTILE }, [{ path: 'apps/portal/src/x/Hostile.ts', reason: '' }])
      .some((e) => /without a reason/.test(e)));
  expect('a stale exception is refused',
    only(selftestErrors({ 'apps/portal/src/x/Guarded.ts': SELFTEST_GUARDED }, [{ path: 'apps/portal/src/x/Guarded.ts', reason }]), /stale exception/));
  expect('an exception list above the ceiling is refused',
    selftestErrors({ 'apps/portal/src/x/Hostile.ts': SELFTEST_HOSTILE }, [{ path: 'apps/portal/src/x/Hostile.ts', reason }], { maxExceptions: 0 })
      .some((e) => /shrink-only ceiling/.test(e)));
  expect('an empty scanned root fails its floor (INV-VERIFY-002)',
    selftestErrors({}, null, { roots: ['apps/portal/src/empty'] }).some((e) => /scanned only 0 source files/.test(e)));
  expect('a content type alone marks a producer', producerSignals(`const t = { type: 'text/csv' };`).includes('content-type'));
  expect('a produced .xlsx file name marks a producer', producerSignals(`save(b, 'grades.xlsx');`).includes('filename'));
  expect('an ExcelJS workbook marks a writer', producerSignals(`const wb = new ExcelJS.Workbook();`).includes('writer'));
  expect('a comma-only template row marks a writer', producerSignals('const row = `${a},${b},${c}`;').includes('writer'));
  expect('a Dart CSV converter marks a writer', producerSignals(`final c = ListToCsvConverter();`, { dart: true }).includes('writer'));
  expect('a comment and a repository path are not producers',
    producerSignals(`// type: 'text/csv'\nconst p = 'docs/PRODUCT_REQUIREMENT_REGISTER.csv';`).length === 0);
  return failures;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href && process.argv.includes('--selftest')) {
  const failures = selftest();
  if (failures.length) {
    for (const f of failures) console.error(`export-formula-guard: SELFTEST FAIL ${f}`);
    process.exit(1);
  }
  console.log(`export-formula-guard: SELFTEST PASS ${selftest.cases} hostile cases classified`);
  process.exit(0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { errors, producers, scanned } = check();
  const guarded = producers.filter((p) => p.guarded).length;
  if (process.argv.includes('--list')) for (const p of producers) console.log(`${p.guarded ? 'guarded  ' : 'UNGUARDED'} ${p.path} [${p.signals.join(',')}]`);
  if (errors.length) {
    for (const e of errors) console.error(`FAIL: ${e}`);
    console.error('Every export must neutralize formula-leading cells (INV-SEC-111).');
    process.exit(1);
  }
  console.log(`PASS: ${scanned} source files scanned; ${producers.length} spreadsheet/CSV producers: ${guarded} import the formula guard, ${producers.length - guarded} listed exceptions (INV-SEC-111)`);
}
