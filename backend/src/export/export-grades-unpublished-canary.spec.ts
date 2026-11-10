import { ExportGradesController } from './export-grades.controller';

// BP-GRADE-PUBLISH-001 / FR-009 canary probe over the export channel. The export
// reads `grades` through the service-role Supabase client, so tenant and
// publication predicates must be in the query itself. The fake builder below
// records every filter the controller applies and evaluates them against seeded
// rows, so a missing publication predicate lets the unpublished canary through.
type Row = Record<string, any>;
type Filter = { op: 'eq' | 'is' | 'not-is'; col: string; val: unknown };

const TENANT = 'tenant-1';
const STUDENT = '11111111-1111-4111-8111-111111111111';

function grade(over: Row): Row {
  return {
    tenant_id: TENANT,
    student_id: STUDENT,
    term_id: '22222222-2222-4222-9222-222222222222',
    letter_grade: 'B',
    remarks: null,
    deleted_at: null,
    verified_at: null,
    assessments: { name: 'Test', tenant_id: TENANT },
    subjects: { name: 'Maths', tenant_id: TENANT },
    ...over,
  };
}

// Distinct canary scores: each unpublished or withdrawn value must never appear.
const ROWS: Row[] = [
  grade({ marks_obtained: 11.11, id: 'draft' }),
  grade({ marks_obtained: 22.22, id: 'submitted' }),
  grade({
    marks_obtained: 33.33,
    id: 'withdrawn',
    verified_at: new Date('2026-10-01'),
    deleted_at: new Date('2026-10-02'),
  }),
  grade({
    marks_obtained: 44.44,
    id: 'published',
    verified_at: new Date('2026-10-01'),
  }),
];

function evaluate(rows: Row[], filters: Filter[]): Row[] {
  return rows.filter((row) =>
    filters.every((f) => {
      const value = row[f.col];
      if (f.op === 'eq') return value === f.val;
      if (f.op === 'is') return (value ?? null) === f.val;
      return value !== null && value !== undefined; // not-is null
    }),
  );
}

function fakeSupabase(rows: Row[]) {
  const filters: Filter[] = [];
  const builder: Record<string, unknown> = {};
  Object.assign(builder, {
    select: () => builder,
    eq: (col: string, val: unknown) => {
      filters.push({ op: 'eq', col, val });
      return builder;
    },
    is: (col: string, val: unknown) => {
      filters.push({ op: 'is', col, val });
      return builder;
    },
    not: (col: string, op: string, val: unknown) => {
      if (op !== 'is' || val !== null) throw new Error(`unexpected not(${op})`);
      filters.push({ op: 'not-is', col, val: null });
      return builder;
    },
    then: (
      resolve: (v: unknown) => unknown,
      reject?: (e: unknown) => unknown,
    ) =>
      Promise.resolve({ data: evaluate(rows, filters), error: null }).then(
        resolve,
        reject,
      ),
  });
  const supabase = {
    getClient: () => ({ from: () => builder }),
  } as never;
  return { supabase, filters };
}

describe('FR-009 unpublished-grade canary: grade export channel', () => {
  async function exportedRows(): Promise<Row[]> {
    const { supabase } = fakeSupabase(ROWS);
    const exportService = {
      exportGrades: jest.fn(async () => ({
        data: Buffer.from(''),
        mimeType: 'text/csv',
        extension: 'csv',
      })),
    };
    const res = { setHeader: jest.fn(), send: jest.fn() };
    const controller = new ExportGradesController(
      exportService as never,
      supabase,
    );
    await controller.exportGrades(
      'csv',
      '',
      '',
      { user: { tenant_id: TENANT } } as never,
      res as never,
    );
    return exportService.exportGrades.mock.calls[0][0] as Row[];
  }

  it('an unpublished draft or submitted grade never reaches the export', async () => {
    const exported = JSON.stringify(await exportedRows());

    expect(exported).not.toContain('11.11');
    expect(exported).not.toContain('22.22');
  });

  it('a withdrawn grade never reaches the export', async () => {
    expect(JSON.stringify(await exportedRows())).not.toContain('33.33');
  });

  it('control: a published grade still exports', async () => {
    expect(await exportedRows()).toEqual([
      expect.objectContaining({ score: 44.44 }),
    ]);
  });
});
