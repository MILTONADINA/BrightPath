import { neutralizeSpreadsheetValue } from '@/lib/spreadsheet-safe';
import Papa from 'papaparse';

/** Encode one spreadsheet-safe RFC-4180 field. */
export function encodeCsvCell(value: unknown, quote: 'always'): string;
export function encodeCsvCell(value: unknown): string;
export function encodeCsvCell(value: unknown, quote?: 'always'): string {
  const safe = String(neutralizeSpreadsheetValue(value ?? ''));
  return quote === 'always' || /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export interface CsvOptions {
  lineEnding?: '\n' | '\r\n';
  quote?: 'always';
  bom?: boolean;
  quoted?: readonly (readonly boolean[])[];
}

interface CsvArtifact {
  rows: string[][];
  options: CsvOptions;
  expected: string;
}

/** The single CSV text producer; callers supply cells, never encoded row fragments. */
export function buildCsv(
  input: ReadonlyArray<ReadonlyArray<unknown>> | CsvArtifact,
  options: CsvOptions = {}
): string {
  const artifact = 'expected' in input ? input : null;
  const rows = artifact ? artifact.rows : (input as ReadonlyArray<ReadonlyArray<unknown>>);
  options = artifact?.options ?? options;
  const text =
    (options.bom ? '\uFEFF' : '') +
    rows
      .map((row, r) =>
        row
          .map((cell, c) =>
            options.quote || options.quoted?.[r]?.[c]
              ? encodeCsvCell(cell, 'always')
              : encodeCsvCell(cell)
          )
          .join(',')
      )
      .join(options.lineEnding ?? '\r\n');
  // Content-addressed artifacts must not silently change at the download boundary.
  if (artifact && text !== artifact.expected)
    throw new Error('CSV artifact representation changed');
  return text;
}

export const serializeCsvRows = buildCsv;

/** Decode backend artifacts before handing their cells to the shared producer. */
export function parseCsvRows(text: string): string[][] {
  const parsed = Papa.parse<string[]>(text, { delimiter: ',' });
  if (parsed.errors.length) throw new Error('Invalid CSV artifact');
  return parsed.data;
}

/** Retain the exact quoting/record format of an already safe backend artifact. */
export function parseCsvArtifact(text: string): CsvArtifact {
  const parsed = Papa.parse<string[]>(text, { delimiter: ',' });
  if (parsed.errors.length) throw new Error('Invalid CSV artifact');
  const quoted: boolean[][] = [[]];
  const body = text.replace(/^\uFEFF/, '');
  let row = 0;
  for (const match of body.matchAll(/(?:^|,|\r\n|\r|\n)("(?:[^"]|"")*"|[^,"\r\n]*)/g)) {
    const separator = match[0].slice(0, match[0].length - match[1].length);
    if (/[\r\n]/.test(separator)) {
      row++;
      quoted.push([]);
    }
    quoted[row].push(match[1].startsWith('"'));
  }
  return {
    rows: parsed.data,
    expected: text,
    options: {
      quoted,
      bom: text.startsWith('\uFEFF'),
      lineEnding: parsed.meta.linebreak === '\r\n' ? '\r\n' : '\n',
    },
  };
}

/** Re-encode fixed templates stored as CSV text with the same cell policy. */
export function serializeCsvTemplate(template: string): string {
  const parsed = Papa.parse<string[]>(template, { delimiter: ',' });
  if (parsed.errors.length || parsed.data.some((row) => row.length !== parsed.data[0].length)) {
    throw new Error('Invalid fixed CSV template');
  }
  return serializeCsvRows(parsed.data);
}
