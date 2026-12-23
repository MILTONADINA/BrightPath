/**
 * Regression specs for the single-record grade upsert (grade-upsert-one.helper.ts).
 *
 * Moved verbatim from grades-convergence.repro.spec.ts; the assertions are
 * unchanged. The fake Prisma client is predicate-faithful: findFirst/update/
 * create apply the caller's real `where`, so a missing subject, term or
 * tenant predicate changes which row matches.
 *
 * Clauses: INV-TENANCY-023 (full composite-key predicate on the existing-row
 * lookup) and INV-DATA-007 (re-save recomputes derived grading; a restored
 * tombstone carries no verifier stamp).
 */
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGradeDto } from './dto/create-grade.dto';
import { upsertOneGrade } from './grade-upsert-one.helper';

// Lock helper is not under test; the candidate's own predicates are.
jest.mock('./grades-assessment-write-lock.helper', () => ({
  assertAssessmentsAcceptGradeWrites: jest.fn(
    async () => new Map<string, number>(),
  ),
  // FR-006: write paths read the locked exact maximum through this export.
  lockAssessmentsForGradeWrites: jest.fn(
    async () => new Map<string, { exact: unknown; legacy: number }>(),
  ),
}));

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;
type Seed = Record<string, Row[]>;
type Outcome<T> = { ok: T } | { err: unknown };

const T1 = 't1';
const T2 = 't2';

// ─── predicate-faithful fake ───────────────────────────────────────────────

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

  return {
    prisma: client as PrismaService,
    tx: client as Prisma.TransactionClient,
    tables,
  };
}

const settle = <T>(p: Promise<T>): Promise<Outcome<T>> =>
  p.then(
    (ok) => ({ ok }),
    (err: unknown) => ({ err }),
  );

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

// ─── single upsert: subject-blind existing lookup, stale derived fields, tombstones ───

describe('grade-upsert-one.helper.ts:26 existing lookup ignores subject and term', () => {
  it('does not change a subject-A grade when a subject-B write arrives for the same assessment', async () => {
    const row = grade({ id: 'g-a', subject_id: 'subj-a', marks_obtained: 40 });
    const db = makeDb({ grades: [row] });
    await settle(
      upsertOneGrade(
        db.tx,
        dto({ subject_id: 'subj-b', marks_obtained: 80 }),
        'u1',
        100,
      ),
    );
    expect(row.marks_obtained).toBe(40);
  });
});

describe('grade-upsert-one.helper.ts:50 update branch keeps derived letter and points stale', () => {
  it('does not keep the previous letter or points after a re-save changes the marks', async () => {
    const row = grade({
      id: 'g-l',
      marks_obtained: 40,
      letter_grade: 'D',
      points: 1,
    });
    const db = makeDb({ grades: [row] });
    await upsertOneGrade(db.tx, dto({ marks_obtained: 95 }), 'u1', 100);
    expect(row.marks_obtained).toBe(95);
    expect(row.letter_grade).not.toBe('D');
    expect(row.points).not.toBe(1);
  });
});

describe('grade-upsert-one.helper.ts:43 restores a soft-deleted verified grade and keeps its stamp', () => {
  it('does not keep the verifier stamp on a restored row whose marks changed', async () => {
    const row = grade({
      id: 'g-v',
      marks_obtained: 60,
      letter_grade: 'C',
      points: 2,
      verified_by: 'verifier-1',
      verified_at: new Date('2026-10-01'),
      deleted_at: new Date('2026-10-02'),
    });
    const db = makeDb({ grades: [row] });
    const outcome = await settle(
      upsertOneGrade(db.tx, dto({ marks_obtained: 90 }), 'u1', 100),
    );
    if ('ok' in outcome) {
      expect(row.marks_obtained).toBe(90);
      expect(row.verified_at).toBeNull();
      expect(row.verified_by).toBeNull();
    }
  });
});

// ─── positive controls: the tightened predicate must not deny the legitimate caller ───

describe('grade-upsert-one.helper.ts controls for INV-TENANCY-023 and INV-DATA-007', () => {
  it('control: a re-save of the same subject and term still updates the existing row', async () => {
    const row = grade({
      id: 'g-same',
      subject_id: 'subj-a',
      term_id: 'term1',
      marks_obtained: 40,
    });
    const db = makeDb({ grades: [row] });
    await upsertOneGrade(
      db.tx,
      dto({ subject_id: 'subj-a', term_id: 'term1', marks_obtained: 70 }),
      'u1',
      100,
    );
    expect(db.tables.grades).toHaveLength(1);
    expect(row.marks_obtained).toBe(70);
  });

  it('control: a write for the same student and assessment in another term creates a row, not an update', async () => {
    const row = grade({ id: 'g-t1', term_id: 'term1', marks_obtained: 40 });
    const db = makeDb({ grades: [row] });
    await upsertOneGrade(
      db.tx,
      dto({ term_id: 'term2', marks_obtained: 80 }),
      'u1',
      100,
    );
    expect(row.marks_obtained).toBe(40);
    expect(db.tables.grades).toHaveLength(2);
  });

  it('control: a re-save with an explicit letter keeps that letter and stores the supplied points', async () => {
    const row = grade({
      id: 'g-x',
      marks_obtained: 40,
      letter_grade: 'D',
      points: 1,
    });
    const db = makeDb({ grades: [row] });
    await upsertOneGrade(
      db.tx,
      dto({ marks_obtained: 95, letter_grade: 'A+', points: 4 }),
      'u1',
      100,
    );
    expect(row.letter_grade).toBe('A+');
    expect(row.points).toBe(4);
  });

  it('INV-TENANCY-001: the existing-row update is predicated on the write tenant', async () => {
    const row = grade({ id: 'g-scope', marks_obtained: 40 });
    const db = makeDb({ grades: [row] });
    const updateWheres: Where[] = [];
    const tx = new Proxy(db.tx as object, {
      get: (target, prop) => {
        const delegate = Reflect.get(target, prop) as {
          update: (args: { where: Where; data: Row }) => Promise<Row>;
        };
        if (prop !== 'grades') return delegate;
        return {
          ...delegate,
          update: (args: { where: Where; data: Row }) => {
            updateWheres.push(args.where);
            return delegate.update(args);
          },
        };
      },
    }) as Prisma.TransactionClient;
    await upsertOneGrade(tx, dto({ marks_obtained: 70 }), 'u1', 100);
    expect(row.marks_obtained).toBe(70);
    expect(updateWheres).toEqual([{ id: 'g-scope', tenant_id: T1 }]);
  });

  it('control: a tombstone of another tenant is not restored by this tenant write', async () => {
    const foreign = grade({
      id: 'g-t2',
      tenant_id: T2,
      deleted_at: new Date('2026-10-02'),
    });
    const db = makeDb({ grades: [foreign] });
    await upsertOneGrade(db.tx, dto({ marks_obtained: 90 }), 'u1', 100);
    expect(foreign.deleted_at).not.toBeNull();
    expect(db.tables.grades).toHaveLength(2);
  });
});

describe('grade-upsert-one.helper.ts ADR-006 / CTO-GRADE-SCALE-SCOPE-001: a write is lettered by its own school scale', () => {
  it('letters a write for school org-b with org-b scale, not the sibling org-a scale', async () => {
    const db = makeDb({
      grading_systems: [
        {
          id: 'gs-a',
          tenant_id: T1,
          organization_id: 'org-a',
          is_active: true,
          is_default: true,
          grade_ranges: [
            { letter: 'A', minScore: 80 },
            { letter: 'C', minScore: 0 },
          ],
        },
        {
          id: 'gs-b',
          tenant_id: T1,
          organization_id: 'org-b',
          is_active: true,
          is_default: true,
          grade_ranges: [
            { letter: 'A', minScore: 90 },
            { letter: 'B', minScore: 0 },
          ],
        },
      ],
    });
    const { grade } = await upsertOneGrade(
      db.tx,
      dto({ marks_obtained: 85 }),
      'u1',
      100,
      'org-b',
    );
    expect(grade.letter_grade).toBe('B');
  });
});
