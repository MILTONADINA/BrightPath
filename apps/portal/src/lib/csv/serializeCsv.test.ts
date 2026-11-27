import { describe, expect, it } from 'vitest';
import { encodeCsvCell, serializeCsvRows } from './serializeCsv';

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
  it('joins records with CRLF and fields with commas', () => {
    expect(
      serializeCsvRows([
        ['name', 'amount'],
        ['Ama', 12],
        ['Kofi', null],
      ]),
    ).toBe('name,amount\r\nAma,12\r\nKofi,');
  });
});
