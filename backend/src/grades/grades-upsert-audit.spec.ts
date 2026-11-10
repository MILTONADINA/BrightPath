/**
 * Regression specs for the grade save-path audit action (grade-audit.helper.ts,
 * grade-upsert-one.helper.ts, grades-upsert.service.ts, grades-upsert-action.helper.ts).
 *
 * Moved from grades-convergence.repro.spec.ts; the correction assertion is
 * unchanged. The fake Prisma client applies the caller's real `where`, so the
 * audited action follows the row the write actually touched. Clause:
 * INV-DATA-011 (a grade write's audit action names what the write did).
 */
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { CreateGradeDto } from './dto/create-grade.dto';
import { GradesUpsertService } from './grades-upsert.service';

// Lock, marks and verified-batch helpers are not under test; the audit action is.
jest.mock('./grades-assessment-write-lock.helper', () => ({
  assertAssessmentsAcceptGradeWrites: jest.fn(
    async () => new Map<string, number>(),
  ),
}));
jest.mock('./grades-marks-guard.helper', () => ({
  assertGradeMarksWithinAssessmentMax: jest.fn(async () => null),
  resolveAssessmentMaxByAssessment: jest.fn(
    async () => new Map<string, number | null>(),
  ),
}));
jest.mock('./grades-verified-lock.helper', () => ({
  assertNoVerifiedGradeInBatch: jest.fn(async () => undefined),
}));

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;
type Seed = Record<string, Row[]>;

const T1 = 't1';

// ─── predicate-faithful fake (subset used by the save paths) ───────────────

const isObj = (v: unknown): v is Row =>
  typeof v === 'object' &&
  v !== null &&
  !(v instanceof Date) &&
  !Array.isArray(v);

function operatorMatches(value: unknown, cond: Row): boolean {
  if ('in' in cond) {
    if (!Array.isArray(cond.in) || !cond.in.includes(value)) return false;
  }
  if ('not' in cond) {
    if (cond.not === null ? value == null : value === cond.not) return false;
  }
  return true;
}

function matches(row: Row | null, where: Where | undefined): boolean {
  if (where === undefined) return true;
  if (row === null) return false;
  for (const [key, cond] of Object.entries(where)) {
    if (cond === undefined) continue;
    if (key === 'AND') {
      if (!(cond as Where[]).every((w) => matches(row, w))) return false;
      continue;
    }
    if (key === 'OR') {
      if (!(cond as Where[]).some((w) => matches(row, w))) return false;
      continue;
    }
    if (key === 'NOT') throw new Error('fixture: unsupported NOT');
    const value = row[key];
    if (cond === null) {
      if (value !== null && value !== undefined) return false;
      continue;
    }
    if (isObj(cond)) {
      const keys = Object.keys(cond);
      if (keys.length === 0) continue;
      if (keys.every((k) => k === 'in' || k === 'not')) {
        if (!operatorMatches(value, cond)) return false;
        continue;
      }
      if (value === undefined) {
        throw new Error(`fixture row lacks relation "${key}"`);
      }
      if (!matches(isObj(value) ? value : null, cond)) return false;
      continue;
    }
    if (value !== cond) return false;
  }
  return true;
}

function makeDb(seed: Seed) {
  const tables: Record<string, Row[]> = { ...seed };
  let seq = 0;
  const rowsOf = (name: string): Row[] => (tables[name] ??= []);
  const pick = (name: string, where?: Where): Row[] =>
    rowsOf(name).filter((r) => matches(r, where));
  const applyData = (row: Row, data: Row): void => {
    for (const [k, v] of Object.entries(data)) if (v !== undefined) row[k] = v;
  };

  const model = (name: string) => ({
    findFirst: async (args: { where?: Where } = {}) =>
      pick(name, args.where)[0] ?? null,
    findMany: async (args: { where?: Where; take?: number } = {}) => {
      const hits = pick(name, args.where);
      return args.take === undefined ? hits : hits.slice(0, args.take);
    },
    update: async (args: { where: Where; data: Row }) => {
      const hit = pick(name, args.where)[0];
      if (!hit) {
        throw new Error(
          `fixture: no ${name} row matches ${JSON.stringify(args.where)}`,
        );
      }
      applyData(hit, args.data);
      return hit;
    },
    create: async (args: { data: Row }) => {
      const row: Row = { id: `${name}-${++seq}`, ...args.data };
      rowsOf(name).push(row);
      return row;
    },
    // Prisma compound-unique upsert: matches on the unique key fields AND any
    // extra key fields in where (tenant_id), like the real where clause.
    upsert: async (args: {
      where: Record<string, Row | unknown>;
      create: Row;
      update: Row;
    }) => {
      const keyCond: Row = {};
      for (const [k, v] of Object.entries(args.where)) {
        if (isObj(v)) Object.assign(keyCond, v);
        else keyCond[k] = v;
      }
      const hit = rowsOf(name).find((r) =>
        Object.entries(keyCond).every(([k, v]) => r[k] === v),
      );
      if (hit) {
        applyData(hit, args.update);
        return hit;
      }
      const row: Row = { id: `${name}-${++seq}`, ...args.create };
      rowsOf(name).push(row);
      return row;
    },
  });

  const transaction = async (arg: unknown): Promise<unknown> =>
    typeof arg === 'function'
      ? (arg as (c: unknown) => Promise<unknown>)(client)
      : Promise.all(arg as Promise<unknown>[]);

  const client: unknown = new Proxy(
    {},
    {
      get: (_t, prop) => {
        if (typeof prop !== 'string' || prop === 'then') return undefined;
        if (prop === '$transaction') return transaction;
        return model(prop);
      },
    },
  );

  return { prisma: client as PrismaService, tables };
}

const auditSpy = () => {
  // Typed without a cast: an AuditService instance whose log is a spy
  // (same pattern as grade-audit.helper.spec.ts).
  const audit: AuditService = Object.create(AuditService.prototype);
  const log = jest.spyOn(audit, 'log').mockImplementation();
  return { log, audit };
};

const BASE_VERSION = '2026-11-09T10:00:00.000Z';
const dto = (over: Row = {}): CreateGradeDto =>
  ({
    tenant_id: T1,
    student_id: 's1',
    subject_id: 'subj-a',
    assessment_id: 'as1',
    class_id: 'c1',
    term_id: 'term1',
    marks_obtained: 95,
    max_marks: 100,
    ...over,
  }) as CreateGradeDto;

const grade = (over: Row = {}): Row => ({
  updated_at: new Date(BASE_VERSION),
  id: 'g1',
  tenant_id: T1,
  student_id: 's1',
  subject_id: 'subj-a',
  assessment_id: 'as1',
  term_id: 'term1',
  class_section_id: 'c1',
  marks_obtained: 40,
  max_marks: 100,
  percentage: 40,
  letter_grade: 'D',
  points: 1,
  verified_at: null,
  verified_by: null,
  deleted_at: null,
  withdrawn_at: null,
  entered_by: 'u0',
  ...over,
});

// ─── single save path ──────────────────────────────────────────────────────

describe('grade-audit.helper.ts:66 upsert of an existing grade is audited as CREATE', () => {
  it('audits a correction of an existing grade as UPDATE', async () => {
    const row = grade({ id: 'g-p', marks_obtained: 40 });
    const { prisma } = makeDb({ grades: [row] });
    const { log, audit } = auditSpy();
    await new GradesUpsertService(prisma, audit).upsert(
      dto({ marks_obtained: 95, base_version: BASE_VERSION }),
      'u1',
    );
    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'UPDATE' }),
    );
  });

  it('control: a new single save is still audited as CREATE', async () => {
    const { prisma } = makeDb({ grades: [] });
    const { log, audit } = auditSpy();
    await new GradesUpsertService(prisma, audit).upsert(dto(), 'u1');
    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'CREATE' }),
    );
  });
});

// ─── bulk save path ────────────────────────────────────────────────────────

describe('grades-upsert.service.ts bulkUpsert audits each row by what its write did', () => {
  it('audits a bulk correction of an existing grade as UPDATE', async () => {
    const row = grade({ id: 'g-bp', marks_obtained: 40 });
    const { prisma } = makeDb({ grades: [row] });
    const { log, audit } = auditSpy();
    await new GradesUpsertService(prisma, audit).bulkUpsert(
      [dto({ marks_obtained: 95, base_version: BASE_VERSION })],
      'u1',
    );
    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'UPDATE' }),
    );
  });

  it('control: a new bulk row is still audited as CREATE', async () => {
    const { prisma } = makeDb({ grades: [] });
    const { log, audit } = auditSpy();
    await new GradesUpsertService(prisma, audit).bulkUpsert([dto()], 'u1');
    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'CREATE' }),
    );
  });

  it('audits a mixed batch row by row: the correction UPDATE, the new row CREATE', async () => {
    const row = grade({ id: 'g-m', student_id: 's1', marks_obtained: 40 });
    const { prisma } = makeDb({ grades: [row] });
    const { log, audit } = auditSpy();
    await new GradesUpsertService(prisma, audit).bulkUpsert(
      [
        dto({
          student_id: 's1',
          marks_obtained: 95,
          base_version: BASE_VERSION,
        }),
        dto({ student_id: 's2', marks_obtained: 70 }),
      ],
      'u1',
    );
    expect(log.mock.calls.map(([e]) => e.action)).toEqual(['UPDATE', 'CREATE']);
  });

  it('audits the second of two rows for one new slot in a batch as UPDATE', async () => {
    const { prisma } = makeDb({ grades: [] });
    const { log, audit } = auditSpy();
    await new GradesUpsertService(prisma, audit).bulkUpsert(
      [dto({ marks_obtained: 60 }), dto({ marks_obtained: 90 })],
      'u1',
    );
    expect(log.mock.calls.map(([e]) => e.action)).toEqual(['CREATE', 'UPDATE']);
  });
});

// ─── createOrRestore (the create() path) ───────────────────────────────────

describe('grades-upsert.service.ts createOrRestore reports the action its write performed', () => {
  const createData = {
    tenant_id: T1,
    student_id: 's1',
    subject_id: 'subj-a',
    assessment_id: 'as1',
    term_id: 'term1',
    marks_obtained: 95,
    max_marks: 100,
    entered_by: 'u1',
  } as Prisma.gradesUncheckedCreateInput;

  it('reports UPDATE when it restores a soft-deleted tombstone', async () => {
    const tomb = grade({ id: 'g-tomb', deleted_at: new Date() });
    const { prisma } = makeDb({ grades: [tomb] });
    const { audit } = auditSpy();
    const { grade: row, action } = await new GradesUpsertService(
      prisma,
      audit,
    ).createOrRestore(createData);
    expect(row.id).toBe('g-tomb');
    expect(action).toBe('UPDATE');
  });

  it('control: reports CREATE for a new slot', async () => {
    const { prisma } = makeDb({ grades: [] });
    const { audit } = auditSpy();
    const { action } = await new GradesUpsertService(
      prisma,
      audit,
    ).createOrRestore(createData);
    expect(action).toBe('CREATE');
  });
});

// ─── bulk pre-read is tenant-scoped (INV-TENANCY-002) ─────────────────────

describe('grades-upsert-action.helper.ts bulk pre-read is tenant-scoped', () => {
  it('a same-slot grade owned by another tenant does not make the new row an UPDATE', async () => {
    // The upsert matches on slot AND tenant_id, so it touches no existing row
    // here. A tenant-less pre-read would find the other tenant's row and audit
    // a correction that never happened.
    const other = grade({ id: 'g-other', tenant_id: 't2', marks_obtained: 40 });
    const { prisma } = makeDb({ grades: [other] });
    const { log, audit } = auditSpy();
    await new GradesUpsertService(prisma, audit).bulkUpsert(
      [dto({ tenant_id: T1, marks_obtained: 95 })],
      'u1',
    );
    expect(log.mock.calls.map(([e]) => e.action)).toEqual(['CREATE']);
  });
});
