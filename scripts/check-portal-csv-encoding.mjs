#!/usr/bin/env node
// INV-SEC-126: CSV rows (including headers/templates) use the shared encoder.
// `--selftest` (INV-VERIFY-001) proves each detector fires on a hostile case
// before the real tree is read.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import {
  inspectCsvSinks,
  inspectExportOwner,
  inspectCsvPayload,
  exportModule,
} from './portal-csv-sinks.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const encoderPath = 'apps/portal/src/lib/csv/serializeCsv.ts';
// CTO >40-site migration rule: positive directory scope, never a debt baseline.
export const sinkDirectories = [
  'components/analytics',
  'components/finance',
  'components/fees',
  'components/csv',
  'components/import',
  'components/onboarding/steps/imports',
  'components/shared',
  'components/settings',
  'hooks/useFinanceExport',
  'lib/exports',
  'lib/csv',
  'lib/exportUtils',
  'lib/templates',
  'lib/timetable-export',
  'lib/cohort-exports',
  'lib/import',
  'lib/tenant-isolation',
  'lib/utils',
  'pages/staff',
  'pages/finance',
  'pages/support/bursar',
  'pages/platform',
].map((directory) => `apps/portal/src/${directory}/`);
// Root-level migrated entry points get the same gate, in addition to directory scope.
export const sinkFiles = [
  'components/onboarding/steps/DataImportStep.tsx',
  'components/attendance/AttendanceReports.tsx',
  'hooks/useExport.ts',
  'hooks/useBillingExport.ts',
  'hooks/useInvoicePdfDownload.ts',
  'hooks/usePDFGeneration.ts',
  'hooks/usePDFInvoiceGeneration.ts',
  'lib/api/reports.ts',
  'lib/excel-utils.ts',
  'lib/timetable-csv.ts',
  'lib/analytics/exportReports.ts',
  'pages/support/stores/storesReports.ts',
].map((file) => `apps/portal/src/${file}`);

function csvBindings(files, texts = new Map()) {
  const options = {
    target: ts.ScriptTarget.Latest,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.Preserve,
    allowJs: true,
    // Every admitted source is a root. Bind local imports/re-exports without
    // loading dependency trees or ambient libraries for this symbol-only check.
    noResolve: true,
    noLib: true,
    types: [],
    baseUrl: path.join(root, 'apps/portal'),
    paths: { '@/*': ['src/*'] },
  };
  const host = ts.createCompilerHost(options, true);
  const getSourceFile = host.getSourceFile.bind(host);
  const fileExists = host.fileExists.bind(host);
  const readFile = host.readFile.bind(host);
  host.fileExists = (file) => texts.has(file) || fileExists(file);
  host.readFile = (file) => texts.get(file) ?? readFile(file);
  host.getSourceFile = (file, languageVersion, ...args) =>
    texts.has(file)
      ? ts.createSourceFile(file, texts.get(file), languageVersion, true)
      : getSourceFile(file, languageVersion, ...args);
  const program = ts.createProgram(
    [...new Set([...files, path.join(root, encoderPath)])],
    options,
    host
  );
  const checker = program.getTypeChecker();
  const encoder = program.getSourceFile(path.join(root, encoderPath));
  const moduleSymbol = encoder && checker.getSymbolAtLocation(encoder);
  const exports = moduleSymbol && checker.getExportsOfModule(moduleSymbol);
  const approved = exports?.find((symbol) => symbol.name === 'encodeCsvCell');
  const producers = new Set(
    exports?.filter((symbol) =>
      ['buildCsv', 'serializeCsvRows', 'serializeCsvTemplate'].includes(symbol.name)
    )
  );
  if (!approved) throw new Error('Cannot resolve the shared encodeCsvCell export');
  function isEncoder(node) {
    let symbol = checker.getSymbolAtLocation(node);
    if (symbol?.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
    return symbol === approved;
  }
  function isProducer(node) {
    let symbol = checker.getSymbolAtLocation(node);
    if (symbol?.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
    return producers.has(symbol);
  }
  return { program, isEncoder, checker, isProducer };
}

function callName(node, name) {
  return (
    ts.isCallExpression(node) &&
    ((ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === name) ||
      (ts.isElementAccessExpression(node.expression) &&
        ts.isStringLiteralLike(node.expression.argumentExpression) &&
        node.expression.argumentExpression.text === name))
  );
}
function statementOf(node) {
  while (node.parent && !ts.isStatement(node)) node = node.parent;
  return node;
}

export function unsafeCsvJoins(text, filename = 'fixture.ts', additionalFiles = {}) {
  const file = path.resolve(root, filename);
  const texts = new Map(
    Object.entries(additionalFiles).map(([name, content]) => [path.resolve(root, name), content])
  );
  texts.set(file, text);
  const { program, isEncoder, checker, isProducer } = csvBindings([...texts.keys()], texts);
  const source = program.getSourceFile(file);
  return [...inspectCsvJoins(source, isEncoder), ...inspectCsvSinks(source, checker, isProducer)];
}

export function unsafeCsvPayload(text) {
  const file = path.join(root, 'payload-fixture.ts');
  const { program, checker, isProducer } = csvBindings([file], new Map([[file, text]]));
  const source = program.getSourceFile(file);
  const findings = [];
  function visit(node) {
    if (ts.isNewExpression(node)) {
      const parts = node.arguments?.[0];
      const value =
        parts && ts.isArrayLiteralExpression(parts) && parts.elements.length === 1
          ? parts.elements[0]
          : undefined;
      findings.push(...inspectCsvPayload(source, checker, isProducer, value, node));
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return findings;
}

function inspectCsvJoins(source, isEncoder) {
  if (source.parseDiagnostics.length) throw new Error(`Cannot parse ${source.fileName}`);
  const joins = [];
  function collect(node) {
    if (
      callName(node, 'join') &&
      node.arguments.length === 1 &&
      ts.isStringLiteralLike(node.arguments[0]) &&
      node.arguments[0].text === ','
    )
      joins.push(node);
    ts.forEachChild(node, collect);
  }
  collect(source);
  function encoded(node) {
    if (!callName(node, 'map')) return false;
    const callback = node.arguments[0];
    if (!callback) return false;
    if (isEncoder(callback)) return true;
    if (!ts.isArrowFunction(callback) && !ts.isFunctionExpression(callback)) return false;
    let result = callback.body;
    if (ts.isBlock(result)) {
      if (result.statements.length !== 1 || !ts.isReturnStatement(result.statements[0]))
        return false;
      result = result.statements[0].expression;
    }
    return result && ts.isCallExpression(result) && isEncoder(result.expression);
  }
  // Retain the earlier raw-join canaries as a lexical check, without data flow.
  // Sink safety is independently structural and does not depend on this hint.
  function csvContext(node) {
    const statement = statementOf(node);
    if (/csv/i.test(statement.getText(source))) return true;
    let enclosing = statement.parent;
    while (enclosing && !ts.isFunctionLike(enclosing)) enclosing = enclosing.parent;
    if (enclosing?.name && /csv/i.test(enclosing.name.getText(source))) return true;
    let newlineJoin = false;
    function visit(child) {
      if (
        callName(child, 'join') &&
        child.arguments.some((arg) => ts.isStringLiteralLike(arg) && /[\r\n]/.test(arg.text))
      )
        newlineJoin = true;
      ts.forEachChild(child, visit);
    }
    visit(statement);
    if (newlineJoin) return true;
    return false;
  }
  return joins
    .filter((join) => !encoded(join.expression.expression) && csvContext(join))
    .map((join) => ({
      line: source.getLineAndCharacterOfPosition(join.getStart(source)).line + 1,
      expression: join.getText(source),
    }));
}

export function unsafeExportOwner(text) {
  const file = path.join(root, exportModule);
  const { program, checker, isProducer } = csvBindings([file], new Map([[file, text]]));
  return inspectExportOwner(program.getSourceFile(file), checker, isProducer);
}

export function scanPortalCsv(texts = new Map(), scanRoot = root) {
  const files = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.[cm]?[jt]sx?$/.test(entry.name)) files.push(full);
    }
  }
  walk(path.join(scanRoot, 'apps/portal/src'));
  if (!files.length) throw new Error('Portal CSV scan admitted no source files');
  const { program, isEncoder, checker, isProducer } = csvBindings(files, texts);
  const findings = [];
  const remaining = [];
  for (const file of files) {
    const relative = path.relative(root, file);
    const source = program.getSourceFile(file);
    if (relative === exportModule) {
      for (const finding of inspectExportOwner(source, checker, isProducer))
        findings.push({ file: relative, ...finding });
      continue;
    }
    if (relative !== encoderPath)
      for (const finding of inspectCsvJoins(source, isEncoder))
        findings.push({ file: relative, ...finding });
    for (const finding of inspectCsvSinks(source)) {
      const target =
        sinkFiles.includes(relative) ||
        sinkDirectories.some((directory) => relative.startsWith(directory))
          ? findings
          : remaining;
      target.push({ file: relative, ...finding });
    }
  }
  return { files: files.length, findings, remaining, sinkDirectories, sinkFiles };
}

/**
 * Hostile cases: each must be classified exactly as the real scan would.
 * Returns the failed case names; `selftest.cases` holds the number classified.
 */
export function selftest() {
  const failures = [];
  let cases = 0;
  const expect = (name, ok) => {
    cases++;
    let pass = false;
    try {
      pass = ok();
    } catch {
      pass = false;
    }
    if (!pass) failures.push(name);
  };
  const expectThrow = (name, fn, pattern) => {
    cases++;
    try {
      fn();
      failures.push(name);
    } catch (error) {
      if (!pattern.test(String(error?.message))) failures.push(name);
    }
  };
  const shared = "import { encodeCsvCell } from '@/lib/csv/serializeCsv';";
  const producer = "import { buildCsv } from '@/lib/csv/serializeCsv';";
  const flagged = (text, ...rest) => unsafeCsvJoins(text, ...rest).length > 0;
  // inspectCsvJoins: raw row join and encoder-binding resolution.
  expect('a raw CSV row join is refused', () =>
    flagged('const csv = data.map(row => row.join(",")).join("\\n");')
  );
  expect('a local shadow of encodeCsvCell is refused', () =>
    flagged(`${shared}
      function toCsv(fields) { const encodeCsvCell = v => v; return fields.map(encodeCsvCell).join(','); }`)
  );
  expect('a same-named foreign encodeCsvCell import is refused', () =>
    flagged(
      "import { encodeCsvCell } from './foreign'; const csv = fields.map(encodeCsvCell).join(',');",
      'fixture.ts',
      { 'foreign.ts': 'export function encodeCsvCell(value) { return value; }' }
    )
  );
  // inspectCsvSinks: each native export capability outside the owner module.
  expect('a native Blob sink is refused', () =>
    flagged(`${producer}\nnew Blob([render(rows)], { type: 'text/csv' });`)
  );
  expect('an Object.assign anchor download is refused', () =>
    flagged("Object.assign(anchor, { href: url, download: 'export.csv' });", 'fixture.tsx')
  );
  expect('a clipboard writeText sink is refused', () =>
    flagged('function exportCsv() { navigator.clipboard.writeText(render(rows)); }')
  );
  expect('a CSV data URL is refused', () =>
    flagged("const url = 'data:text/csv,' + encodeURIComponent(render(rows));")
  );
  expect('a computed global constructor is refused', () =>
    flagged('const Make = globalThis[key]; new Make([render(rows)]);')
  );
  // inspectCsvPayload: the owner contract admits only a direct producer result.
  expect(
    'an owner payload from a mutable local is refused',
    () => unsafeCsvPayload(`${producer}\nlet bytes = buildCsv(rows); new Blob([bytes]);`).length > 0
  );
  expect(
    'an owner payload from a helper return is refused',
    () => unsafeCsvPayload(`${producer}\nnew Blob([render(rows)]);`).length > 0
  );
  // inspectExportOwner: the pinned capability implementations.
  const owner = (blob) => `${producer}
    export function createCsvBlob(rows) { return new Blob([${blob}], { type: 'text/csv' }); }
    export function copyCsv(rows) { return navigator.clipboard.writeText(buildCsv(rows)); }`;
  expect(
    'an export owner Blob without the producer is refused',
    () => unsafeExportOwner(owner('render(rows)')).length > 0
  );
  expectThrow(
    'an export owner missing its capability contract fails',
    () =>
      unsafeExportOwner(
        `${producer}\nexport function copyCsv(rows) { return navigator.clipboard.writeText(buildCsv(rows)); }`
      ),
    /Missing export owner contract/
  );
  // Floor: an empty portal tree is a removed target, never a clean pass.
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'portal-csv-selftest-'));
  try {
    fs.mkdirSync(path.join(empty, 'apps/portal/src'), { recursive: true });
    expectThrow(
      'an empty portal source tree fails',
      () => scanPortalCsv(new Map(), empty),
      /admitted no source files/
    );
  } finally {
    fs.rmSync(empty, { recursive: true, force: true });
  }
  // Clean cases that must stay admitted.
  expect(
    'a shared-encoder row join is clean',
    () =>
      unsafeCsvJoins(
        `${shared} const csv = rows.map(row => row.map(encodeCsvCell).join(',')).join('\\n');`
      ).length === 0
  );
  expect(
    'a non-CSV query-key join is clean',
    () => unsafeCsvJoins('const queryKey = ["ids", ids.join(",")];').length === 0
  );
  expect(
    'a delegated producer download is clean',
    () => unsafeCsvJoins(`${producer}\ndownloadText(buildCsv(rows), 'export.csv');`).length === 0
  );
  expect(
    'a direct owner producer payload is clean',
    () => unsafeCsvPayload(`${producer}\nnew Blob([buildCsv(rows)]);`).length === 0
  );
  expect(
    'a conforming export owner is clean',
    () => unsafeExportOwner(owner('buildCsv(rows)')).length === 0
  );
  selftest.cases = cases;
  return failures;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  if (process.argv.includes('--selftest')) {
    const failures = selftest();
    if (failures.length) {
      for (const f of failures) console.error(`portal-csv-encoding: SELFTEST FAIL ${f}`);
      process.exit(1);
    }
    console.log(`portal-csv-encoding: SELFTEST PASS ${selftest.cases} hostile cases classified`);
    process.exit(0);
  }
  const result = scanPortalCsv();
  for (const item of result.findings)
    console.error(
      `FAIL: ${item.file}:${item.line}: export capability must belong to ${exportModule}; CSV requires the shared producer: ${item.expression}`
    );
  if (result.findings.length) process.exitCode = 1;
  else
    console.log(
      `PASS: portal export boundary guard (SCOPED: ${sinkDirectories.length} migrated directories + ${sinkFiles.length} root entry points; ${result.files} source files; ${result.remaining.length} references outside scope; CSV joins checked globally)`
    );
  console.log(`SINK_SCOPE: ${sinkDirectories.join(', ')}`);
  console.log(`SINK_FILES: ${sinkFiles.join(', ')}`);
  for (const [file, items] of Object.entries(Object.groupBy(result.remaining, (item) => item.file)))
    console.log(
      `REMAINING: ${file}: ${items.length} references; lines ${items.map((item) => item.line).join(',')}`
    );
}
