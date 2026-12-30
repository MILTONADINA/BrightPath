import { describe, expect, it } from 'vitest';
import {
  buildCsv,
  parseCsvArtifact,
  encodeCsvCell,
  serializeCsvRows,
  serializeCsvTemplate,
} from './serializeCsv';
import Papa from 'papaparse';

describe('encodeCsvCell', () => {
  it('quotes fields containing commas, quotes or newlines and doubles embedded quotes (RFC-4180)', () => {
    expect(encodeCsvCell('Mensah, Ama')).toBe('"Mensah, Ama"');
    expect(encodeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(encodeCsvCell('line1\nline2')).toBe('"line1\nline2"');
  });

  it('renders null and undefined as empty cells and leaves plain values unquoted', () => {
    expect(encodeCsvCell(null)).toBe('');
    expect(encodeCsvCell(undefined)).toBe('');
    expect(encodeCsvCell('Grade 4')).toBe('Grade 4');
  });

  it('neutralizes spreadsheet formula injection in string cells only', () => {
    expect(encodeCsvCell('=SUM(A1:A9)')).toBe("'=SUM(A1:A9)");
    expect(encodeCsvCell('@cmd')).toBe("'@cmd");
    // Numbers are real data and must pass through untouched.
    expect(encodeCsvCell(-5)).toBe('-5');
  });
});

describe('serializeCsvRows', () => {
  it.each([
    '# run=run-1 version=1\nemployee_id,payee_account_id,account_mask,currency,net_amount\nemp-1,aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa7777,****7777,ZAR,895.00\n',
    '"name","amount","empty"\r\n"Ama","9007199254740993.01",\r\n',
    '\uFEFF"name","note"\r\n"Ama","one,\r\ntwo"\r\n',
    'name,note\nAma,"\'@SUM(1,2)"\n',
    '',
  ])('retains the exact content-addressed artifact bytes: %p', (bytes) => {
    expect(buildCsv(parseCsvArtifact(bytes))).toBe(bytes);
  });

  it('fails closed instead of disclosing an altered or unsafe server artifact', () => {
    expect(() => buildCsv(parseCsvArtifact('name,note\nAma,=1+1\n'))).toThrow(
      'CSV artifact representation changed'
    );
    expect(() => buildCsv(parseCsvArtifact('name\n"unterminated'))).toThrow('Invalid CSV artifact');
  });
  it('joins records with CRLF and fields with commas', () => {
    expect(
      serializeCsvRows([
        ['name', 'amount'],
        ['Ama', 12],
        ['Kofi', null],
      ])
    ).toBe('name,amount\r\nAma,12\r\nKofi,');
  });
});

describe('fixed template and quoted-output compatibility', () => {
  it('retains legacy always-quoted output through the shared encoder', () => {
    expect(encodeCsvCell('Record Type', 'always')).toBe('"Record Type"');
    expect(encodeCsvCell(null, 'always')).toBe('""');
    expect(['plain', 'second'].map(encodeCsvCell)).toEqual(['plain', 'second']);
  });

  it('parses fixed CSV text and encodes headers and data as literal cells', () => {
    const csv = serializeCsvTemplate('"=SUM(9,2)",description\n+123,"Work, energy, and power"');
    const parsed = Papa.parse<string[]>(csv, { delimiter: ',' });
    expect(parsed.errors).toEqual([]);
    expect(parsed.data).toEqual([
      ["'=SUM(9,2)", 'description'],
      ["'+123", 'Work, energy, and power'],
    ]);
  });

  it('refuses malformed quotes and inconsistent template dimensions', () => {
    expect(() => serializeCsvTemplate('header\n"unterminated')).toThrow(
      'Invalid fixed CSV template'
    );
    expect(() => serializeCsvTemplate('one,two\nthree,four,five')).toThrow(
      'Invalid fixed CSV template'
    );
  });
});
