import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import { expect } from 'vitest';
import Papa from 'papaparse';
import { format } from 'date-fns';
import {
  buildCsv,
  encodeCsvCell,
  serializeCsvRows,
  serializeCsvTemplate,
} from '@/lib/csv/serializeCsv';
import { buildAuditLogCsv } from '@/components/settings/audit-log-csv';
import { neutralizeSpreadsheetValue } from '@/lib/spreadsheet-safe';
import { createCsvBlob, type downloadCsv } from '@/lib/exports/portal-export';

export const probes = [
  ['formula', '=SUM(9,2)', "'=SUM(9,2)"],
  ['quote', 'say "hello"', 'say "hello"'],
  ['comma', 'one,two', 'one,two'],
  ['LF', 'one\ntwo', 'one\ntwo'],
  ['standalone CR', 'one\rtwo', 'one\rtwo'],
  ['CRLF', 'one\r\ntwo', 'one\r\ntwo'],
  ['leading control', '\r=SUM(9,2)', "'\r=SUM(9,2)"],
] as const;

export function parseCsv(csv: string, columns: number, records = 2): string[][] {
  const parsed = Papa.parse<string[]>(csv, { delimiter: ',', skipEmptyLines: true });
  expect(parsed.errors).toEqual([]);
  expect(parsed.data).toHaveLength(records);
  for (const row of parsed.data) expect(row).toHaveLength(columns);
  return parsed.data;
}

export function expectQuoted(csv: string, value: string) {
  if (/[",\r\n]/.test(value)) expect(csv).toContain(`"${value.replace(/"/g, '""')}"`);
}

/** Execute the exact checked-in handler, not a reimplemented serializer.
 * Closure inputs and download side effects are doubled; this is handler-level
 * evidence, not browser reachability, authorization or backend validation proof.
 */
export async function probeHandler(
  relativePath: string,
  handlerName: string,
  bindings: Record<string, unknown> = {}
): Promise<string> {
  const filename = path.resolve(process.cwd(), 'src', relativePath);
  const source = ts.createSourceFile(
    filename,
    readFileSync(filename, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  );
  const handlers: (ts.ArrowFunction | ts.FunctionDeclaration)[] = [];
  const constants: string[] = [];
  function visit(node: ts.Node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
      if (
        node.name.text === handlerName &&
        node.initializer &&
        ts.isArrowFunction(node.initializer)
      )
        handlers.push(node.initializer);
      if (node.name.text === 'TEMPLATE_DATA' && node.initializer)
        constants.push(`const TEMPLATE_DATA = ${node.initializer.getText(source)};`);
    }
    if (ts.isFunctionDeclaration(node) && node.name?.text === handlerName) handlers.push(node);
    ts.forEachChild(node, visit);
  }
  visit(source);
  expect(handlers).toHaveLength(1);
  const handler = handlers[0].getText(source).replace(/^export\s+/, '');
  const compiled = ts.transpileModule(`${constants.join('\n')}\n(${handler})(...__args)`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
    reportDiagnostics: true,
  });
  expect(compiled.diagnostics).toEqual([]);
  const downloads: Blob[] = [];
  const result: unknown = await vm.runInNewContext(
    compiled.outputText,
    {
      Blob,
      Date,
      format,
      buildCsv,
      buildAuditLogCsv,
      serializeCsvRows,
      createCsvBlob,
      downloadCsv: (...[input, , options]: Parameters<typeof downloadCsv>) =>
        downloads.push(createCsvBlob(input, options)),
      encodeCsvCell,
      serializeCsvTemplate,
      neutralizeSpreadsheetValue,
      __args: [],
      downloadDayLabel: () => '2026-12-07',
      downloadBlob: (blob: Blob) => downloads.push(blob),
      toast: () => {},
      URL: {
        createObjectURL: (blob: Blob) => {
          downloads.push(blob);
          return 'blob:probe';
        },
        revokeObjectURL: () => {},
      },
      document: { createElement: () => ({ click: () => {} }) },
      ...bindings,
    },
    { timeout: 1000 }
  );
  if (typeof result === 'string') downloads.push(new Blob([result]));
  expect(downloads).toHaveLength(1);
  return blobText(downloads[0]);
}

export function templateCells(relativePath: string): (string | number)[][] {
  const filename = path.resolve(process.cwd(), 'src', relativePath);
  const source = ts.createSourceFile(
    filename,
    readFileSync(filename, 'utf8'),
    ts.ScriptTarget.Latest,
    true
  );
  let initializer: ts.Expression | undefined;
  function visit(node: ts.Node) {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === 'data' &&
      node.initializer &&
      ts.isArrayLiteralExpression(node.initializer)
    )
      initializer = node.initializer;
    ts.forEachChild(node, visit);
  }
  visit(source);
  if (!initializer) throw new Error('Missing fixed template data');
  return vm.runInNewContext(`(${initializer.getText(source)})`, {}, { timeout: 1000 });
}

export function blobText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}
