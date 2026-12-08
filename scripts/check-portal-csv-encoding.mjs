#!/usr/bin/env node
// INV-SEC-126: CSV rows (including headers/templates) use the shared encoder.
import fs from 'node:fs';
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

export function scanPortalCsv(texts = new Map()) {
  const files = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.[cm]?[jt]sx?$/.test(entry.name)) files.push(full);
    }
  }
  walk(path.join(root, 'apps/portal/src'));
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

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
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
