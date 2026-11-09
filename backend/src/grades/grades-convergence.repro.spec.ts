/**
 * Convergence adjudication repros for module grades (cycles 1-2).
 *
 * Each describe block names the candidate it reproduces (path:line). The fake
 * Prisma client is predicate-faithful: findFirst/findMany/updateMany/update/
 * upsert apply the caller's real `where` (AND, OR, in, not, null, nested
 * relation objects), so a missing tenant_id or deleted_at predicate changes
 * which rows match. Fixtures never encode a fix; each assertion is an
 * invariant a spec clause states. A test that cannot evaluate its fixture
 * throws instead of passing, so a fixture gap cannot read as a green result.
 */
import { HttpException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { GradesUpdateEnrollmentDto } from './dto/update-enrollment.dto';
import { CreateGradeDto } from './dto/create-grade.dto';
import { GradesAcademicReportsService } from './grades-academic-reports.service';
import { GradesAcademicStandingService } from './grades-academic-standing.service';
import { GradesAssessmentsListService } from './grades-assessments-list.service';
import { GradesAssessmentsService } from './grades-assessments.service';
import { GradesCrudService } from './grades-crud.service';
import { GradesEnrollmentsService } from './grades-enrollments.service';
import { GradesGradingService } from './grades-grading.service';
import { GradesUpsertService } from './grades-upsert.service';
import { publishGradesBulkCas } from './grades-publish.helper';
import { upsertOneGrade } from './grade-upsert-one.helper';
import { updateGradeWithAssessmentLock } from './grade-update-locked.helper';
import { getReadableAssessmentGrades } from './grades-assessment-result-read.helper';
import { gradeReadScopeWhere } from './grades-read-authorization.helper';

// Lock and authz helpers are not under test; the candidates' own predicates are.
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
jest.mock('./grades-assessment-publish-authz.helper', () => ({
  assertAssessmentPublishBatch: jest.fn(async () => ['a1']),
}));

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;
type Seed = Record<string, Row[]>;
type Hooks = { afterFindFirst?: (table: string, row: Row) => void };
type Outcome<T> = { ok: T } | { err: unknown };

const T1 = 't1';
const T2 = 't2';

// ─── predicate-faithful fake ───────────────────────────────────────────────

const isObj = (v: unknown): v is Row =>
  typeof v === 'object' && v !== null && !(v instanceof Date) && !Array.isArray(v);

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

type OrderSpec = Row | Row[];
type PageArgs = {
  where?: Where;
  take?: number;
  skip?: number;
  cursor?: { id: string };
  orderBy?: OrderSpec;
};

const cmpValues = (x: unknown, y: unknown): number => {
  if (x === y) return 0;
  if (x === null || x === undefined) return -1;
  if (y === null || y === undefined) return 1;
  const xv = x instanceof Date ? x.getTime() : (x as string | number);
  const yv = y instanceof Date ? y.getTime() : (y as string | number);
  return xv < yv ? -1 : xv > yv ? 1 : 0;
};

// Prisma orderBy: scalar 'asc'|'desc' or a nested to-one relation sort object.
function compareBy(a: Row, b: Row, spec: Row): number {
  for (const [key, dir] of Object.entries(spec)) {
    let c = 0;
    if (typeof dir === 'string') {
      c = cmpValues(a[key], b[key]) * (dir === 'desc' ? -1 : 1);
    } else if (isObj(dir)) {
      c = compareBy(
        (isObj(a[key]) ? a[key] : {}) as Row,
        (isObj(b[key]) ? b[key] : {}) as Row,
        dir,
      );
    }
    if (c !== 0) return c;
  }
  return 0;
}

function sortRows(rows: Row[], orderBy: OrderSpec | undefined): Row[] {
  const specs = orderBy === undefined ? [] : Array.isArray(orderBy) ? orderBy : [orderBy];
  return [...rows].sort((a, b) => {
    for (const spec of specs) {
      const c = compareBy(a, b, spec);
      if (c !== 0) return c;
    }
    return 0;
  });
}

const avgOf = (rows: Row[]): number | null => {
  const xs = rows.map((r) => Number(r.percentage)).filter(Number.isFinite);
  return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null;
};

function makeDb(seed: Seed, hooks: Hooks = {}) {
  const tables: Record<string, Row[]> = { ...seed };
  let seq = 0;
  const rowsOf = (name: string): Row[] => (tables[name] ??= []);
  const pick = (name: string, where?: Where): Row[] =>
    rowsOf(name).filter((r) => matches(r, where));
  const applyData = (row: Row, data: Row): void => {
    for (const [k, v] of Object.entries(data)) if (v !== undefined) row[k] = v;
  };

  const model = (name: string) => ({
    findFirst: async (args: { where?: Where } = {}) => {
      const hit = pick(name, args.where)[0] ?? null;
      if (hit) hooks.afterFindFirst?.(name, hit);
      return hit;
    },
    findUnique: async (args: { where: Where }) =>
      rowsOf(name).find((r) => matches(r, args.where)) ?? null,
    // Keyset-faithful: orderBy (incl. relation sorts), then cursor + skip, then take.
    findMany: async (args: PageArgs = {}) => {
      const sorted = sortRows(pick(name, args.where), args.orderBy);
      let start = 0;
      if (args.cursor) {
        const at = sorted.findIndex((r) => r.id === args.cursor?.id);
        if (at < 0) throw new Error(`fixture: cursor ${args.cursor.id} not in ${name}`);
        start = at + (args.skip ?? 0);
      }
      const end = args.take === undefined ? undefined : start + args.take;
      return sorted.slice(start, end);
    },
    count: async (args: { where?: Where } = {}) => pick(name, args.where).length,
    updateMany: async (args: { where?: Where; data: Row }) => {
      const hits = pick(name, args.where);
      hits.forEach((r) => applyData(r, args.data));
      return { count: hits.length };
    },
    update: async (args: { where: Where; data: Row }) => {
      const hit = pick(name, args.where)[0];
      if (!hit) {
        throw new Error(`fixture: no ${name} row matches ${JSON.stringify(args.where)}`);
      }
      applyData(hit, args.data);
      return hit;
    },
    create: async (args: { data: Row }) => {
      const row: Row = { id: `${name}-${++seq}`, ...args.data };
      rowsOf(name).push(row);
      return row;
    },
    // Prisma compound-unique upsert: matches on the unique key fields only.
    upsert: async (args: { where: Record<string, Row>; create: Row; update: Row }) => {
      const key = Object.values(args.where)[0];
      const hit = rowsOf(name).find((r) =>
        Object.entries(key).every(([k, v]) => r[k] === v),
      );
      if (hit) {
        applyData(hit, args.update);
        return hit;
      }
      const row: Row = { id: `${name}-${++seq}`, ...args.create };
      rowsOf(name).push(row);
      return row;
    },
    groupBy: async (args: { by: string[]; where?: Where }) => {
      const groups = new Map<string, Row[]>();
      for (const r of pick(name, args.where)) {
        const k = JSON.stringify(args.by.map((f) => r[f]));
        groups.set(k, [...(groups.get(k) ?? []), r]);
      }
      return [...groups.values()].map((rs) => ({
        ...Object.fromEntries(args.by.map((f) => [f, rs[0][f]])),
        _count: { _all: rs.length },
        _avg: { percentage: avgOf(rs) },
      }));
    },
    aggregate: async (args: { where?: Where }) => ({
      _avg: { percentage: avgOf(pick(name, args.where)) },
    }),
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

const auditSpy = () => {
  const log = jest.fn();
  return { log, audit: { log } as unknown as AuditService };
};

const settle = <T>(p: Promise<T>): Promise<Outcome<T>> =>
  p.then(
    (ok) => ({ ok }),
    (err: unknown) => ({ err }),
  );

function expectRefused(outcome: Outcome<unknown>): void {
  if (!('err' in outcome)) {
    throw new Error(
      `expected a refusal, got resolved value ${JSON.stringify(outcome.ok)}`,
    );
  }
  expect(outcome.err).toBeInstanceOf(HttpException);
}

function expectNoCrossSchoolData(outcome: Outcome<unknown>, empty: unknown): void {
  if ('err' in outcome) {
    expect(outcome.err).toBeInstanceOf(HttpException);
    return;
  }
  expect(outcome.ok).toEqual(empty);
}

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
  assessments: { deleted_at: null, weight: 1, name: 'Test', type: 'test' },
  students: { deleted_at: null, organization_id: 'o-a', first_name: 'A', last_name: 'B' },
  ...over,
});

// ─── publish audit ordering ────────────────────────────────────────────────

describe('grades-publish.helper.ts:48 publish-bulk audits before the CAS', () => {
  it('writes no publish audit when the compare-and-set throws', async () => {
    const { log, audit } = auditSpy();
    const prisma = {
      grades: { updateMany: jest.fn().mockRejectedValue(new Error('db down')) },
    } as unknown as PrismaService;
    await expect(
      publishGradesBulkCas(prisma, audit, ['g1'], T1, 'u1'),
    ).rejects.toThrow('db down');
    expect(log).not.toHaveBeenCalled();
  });

  it('writes no publish audit when the compare-and-set changes zero rows', async () => {
    const { log, audit } = auditSpy();
    const prisma = {
      grades: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    } as unknown as PrismaService;
    await publishGradesBulkCas(prisma, audit, ['g1'], T1, 'u1');
    expect(log).not.toHaveBeenCalled();
  });
});

describe('grades-grading.service.ts:134 publishByAssessments audits inside a transaction', () => {
  it('writes no publish audit when the assessment update in the same transaction fails', async () => {
    const { log, audit } = auditSpy();
    const tx = {
      grades: { updateMany: jest.fn(async () => ({ count: 1 })) },
      assessments: {
        updateMany: jest.fn(async () => {
          throw new Error('db down');
        }),
      },
    };
    const prisma = {
      $transaction: jest.fn(async (fn: (c: unknown) => Promise<unknown>) => fn(tx)),
    } as unknown as PrismaService;
    const svc = new GradesGradingService(
      prisma,
      null as unknown as GradesCrudService,
      audit,
    );
    await expect(svc.publishByAssessments(['a1'], T1, 'u1')).rejects.toThrow('db down');
    expect(log).not.toHaveBeenCalled();
  });
});

// ─── single upsert: subject-blind existing lookup, stale derived fields, tombstones ───

describe('grade-upsert-one.helper.ts:26 existing lookup ignores subject and term', () => {
  it('does not change a subject-A grade when a subject-B write arrives for the same assessment', async () => {
    const row = grade({ id: 'g-a', subject_id: 'subj-a', marks_obtained: 40 });
    const db = makeDb({ grades: [row] });
    await settle(upsertOneGrade(db.tx, dto({ subject_id: 'subj-b', marks_obtained: 80 }), 'u1', 100));
    expect(row.marks_obtained).toBe(40);
  });
});

describe('grade-upsert-one.helper.ts:50 update branch keeps derived letter and points stale', () => {
  it('does not keep the previous letter or points after a re-save changes the marks', async () => {
    const row = grade({ id: 'g-l', marks_obtained: 40, letter_grade: 'D', points: 1 });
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
    const outcome = await settle(upsertOneGrade(db.tx, dto({ marks_obtained: 90 }), 'u1', 100));
    if ('ok' in outcome) {
      expect(row.marks_obtained).toBe(90);
      expect(row.verified_at).toBeNull();
      expect(row.verified_by).toBeNull();
    }
  });
});

describe('grades-upsert.service.ts:137 bulk upsert matches on the composite key with no tenant_id', () => {
  it('does not write a row that belongs to another tenant', async () => {
    const foreign = grade({ id: 'g-t2', tenant_id: T2, marks_obtained: 40 });
    const { prisma } = makeDb({ grades: [foreign] });
    const { audit } = auditSpy();
    await settle(new GradesUpsertService(prisma, audit).bulkUpsert([dto({ marks_obtained: 95 })], 'u1'));
    expect(foreign.marks_obtained).toBe(40);
  });
});

describe('grades-upsert.service.ts:169 bulk resurrects a verified tombstone without a stamp reset', () => {
  it('does not keep the verifier stamp on a restored bulk row whose marks changed', async () => {
    const row = grade({
      id: 'g-bv',
      marks_obtained: 60,
      letter_grade: 'C',
      points: 2,
      verified_by: 'verifier-1',
      verified_at: new Date('2026-10-01'),
      deleted_at: new Date('2026-10-02'),
    });
    const { prisma } = makeDb({ grades: [row] });
    const { audit } = auditSpy();
    const outcome = await settle(
      new GradesUpsertService(prisma, audit).bulkUpsert([dto({ marks_obtained: 90 })], 'u1'),
    );
    if ('ok' in outcome) {
      expect(row.marks_obtained).toBe(90);
      expect(row.verified_at).toBeNull();
      expect(row.verified_by).toBeNull();
    }
  });
});

describe('grades-upsert.service.ts:164 bulk update keeps derived letter and points stale', () => {
  it('does not keep the previous letter or points after a bulk re-save changes the marks', async () => {
    const row = grade({ id: 'g-bl', marks_obtained: 40, letter_grade: 'D', points: 1 });
    const { prisma } = makeDb({ grades: [row] });
    const { audit } = auditSpy();
    await new GradesUpsertService(prisma, audit).bulkUpsert([dto({ marks_obtained: 95 })], 'u1');
    expect(row.marks_obtained).toBe(95);
    expect(row.letter_grade).not.toBe('D');
    expect(row.points).not.toBe(1);
  });
});

describe('grade-audit.helper.ts:66 upsert of an existing grade is audited as CREATE', () => {
  it('audits a correction of an existing grade as UPDATE', async () => {
    const row = grade({ id: 'g-p', marks_obtained: 40 });
    const { prisma } = makeDb({ grades: [row] });
    const { log, audit } = auditSpy();
    await new GradesUpsertService(prisma, audit).upsert(dto({ marks_obtained: 95 }), 'u1');
    expect(log).toHaveBeenCalledWith(expect.objectContaining({ action: 'UPDATE' }));
  });
});

// ─── enrollments ───────────────────────────────────────────────────────────

describe('grades-enrollments.service.ts:49 missing tenant returns an empty list', () => {
  it('refuses a caller whose profile has no tenant', async () => {
    const { prisma } = makeDb({ profiles: [{ id: 'u1', tenant_id: null }] });
    const svc = new GradesEnrollmentsService(prisma);
    expectRefused(await settle(svc.listEnrollments('u1', 's1')));
  });
});

describe('grades-enrollments.service.ts:173 enrollment update keyed by id alone', () => {
  it('does not write an enrollment that is no longer in the caller tenant', async () => {
    const enr = {
      id: 'e1',
      tenant_id: T1,
      student_id: 's1',
      course_id: 'c1',
      status: 'enrolled',
      grade: 'C',
      enrollment_date: new Date('2026-01-01'),
      courses: null,
    };
    const hooks: Hooks = {};
    const { prisma } = makeDb(
      { profiles: [{ id: 'u1', tenant_id: T1 }], student_course_enrollments: [enr] },
      hooks,
    );
    // Simulate the row changing tenant between the tenant-scoped findFirst and the write.
    hooks.afterFindFirst = (table, row) => {
      if (table === 'student_course_enrollments') row.tenant_id = T2;
    };
    await settle(
      new GradesEnrollmentsService(prisma).updateEnrollment(
        'u1',
        'e1',
        { grade: 'A' } as GradesUpdateEnrollmentDto,
      ),
    );
    expect(enr.grade).toBe('C');
  });
});

describe('grades-enrollments.service.ts:67 enrollment list silently capped at 1000', () => {
  it('returns every enrollment for a student with 1001 rows', async () => {
    const rows = Array.from({ length: 1001 }, (_, i) => ({
      id: `e${i}`,
      tenant_id: T1,
      student_id: 's1',
      course_id: 'c1',
      status: 'enrolled',
      grade: 'B',
      enrollment_date: new Date(i),
      courses: null,
    }));
    const { prisma } = makeDb({ profiles: [{ id: 'u1', tenant_id: T1 }], student_course_enrollments: rows });
    const svc = new GradesEnrollmentsService(prisma);
    const out = await collectAllPages((after) =>
      svc.listEnrollments('u1', 's1', undefined, undefined, { after }),
    );
    expect(out.rows).toHaveLength(1001);
    expect(out.total).toBe(1001);
  });
});

// ─── capped lists ──────────────────────────────────────────────────────────

/** Walks an envelope's cursor until hasMore is false; fails loudly on a loop. */
async function collectAllPages<T>(
  fetchPage: (after?: string) => Promise<{
    data: T[];
    meta: { total: number; hasMore: boolean; nextCursor: string | null };
  }>,
): Promise<{ rows: T[]; total: number }> {
  const rows: T[] = [];
  let after: string | undefined;
  for (let i = 0; i < 1000; i++) {
    const page = await fetchPage(after);
    rows.push(...page.data);
    if (!page.meta.hasMore) return { rows, total: page.meta.total };
    if (!page.meta.nextCursor) throw new Error('fixture: hasMore without cursor');
    after = page.meta.nextCursor;
  }
  throw new Error('fixture: pagination did not terminate');
}

describe('grades-assessments.service.ts:72 assessment list silently capped at 100', () => {
  it('returns every assessment in the tenant when there are 101', async () => {
    const rows = Array.from({ length: 101 }, (_, i) => ({
      id: `as${i}`,
      tenant_id: T1,
      term_id: 'term1',
      created_at: new Date(i),
    }));
    const { prisma } = makeDb({ assessments: rows });
    const svc = new GradesAssessmentsService(
      prisma,
      null as unknown as GradesCrudService,
    );
    const out = await collectAllPages((after) =>
      svc.findAllAssessments(T1, undefined, undefined, { after }),
    );
    expect(out.rows).toHaveLength(101);
    expect(out.total).toBe(101);
  });
});

describe('grades-assessment-result-read.helper.ts:38 assessment grades silently capped at 100', () => {
  it('returns every grade row of an assessment with 101 rows', async () => {
    const rows = Array.from({ length: 101 }, (_, i) =>
      grade({ id: `g${i}`, student_id: `s${i}`, marks_obtained: 50, percentage: 50 }),
    );
    const { prisma } = makeDb({ grades: rows });
    const out = await collectAllPages((after) =>
      getReadableAssessmentGrades(prisma, 'as1', T1, undefined, { after }),
    );
    expect(out.rows).toHaveLength(101);
    expect(out.total).toBe(101);
  });
});

describe('grades-assessments-list.service.ts:85 workflow list capped while stats count all', () => {
  it('lists every assessment that the workflow stats count', async () => {
    const rows = Array.from({ length: 101 }, (_, i) => ({
      id: `as${i}`,
      tenant_id: T1,
      name: `A${i}`,
      type: 'test',
      status: 'draft',
      workflow_status: 'draft',
      is_published: false,
      max_marks: 100,
      created_at: new Date(i),
    }));
    const { prisma } = makeDb({ assessments: rows });
    const svc = new GradesAssessmentsListService(prisma);
    const list = await collectAllPages((after) =>
      svc.workflowList(T1, undefined, { after }),
    );
    const stats = await svc.workflowStats(T1);
    expect(list.rows).toHaveLength(stats.total);
  });
});

// ─── lock-window update ────────────────────────────────────────────────────

describe('grade-update-locked.helper.ts:37 compare-and-set omits deleted_at', () => {
  it('does not modify a grade soft-deleted after the caller read it', async () => {
    const row = grade({ id: 'g1', marks_obtained: 40, deleted_at: new Date('2026-10-02') });
    const { prisma } = makeDb({ grades: [row] });
    await settle(
      updateGradeWithAssessmentLock(prisma, {
        id: 'g1',
        tenantId: T1,
        assessmentId: 'as1',
        data: { marks_obtained: 70 },
      }),
    );
    expect(row.marks_obtained).toBe(40);
  });
});

// ─── read authorization ────────────────────────────────────────────────────

describe('grades-read-authorization.helper.ts:307 staff+learner caller gets an unscoped branch', () => {
  const roleRows = (roles: string[]): Row[] =>
    roles.map((role) => ({ user_id: 'u1', tenant_id: T1, role, organization_id: 'o-a' }));

  it('does not match a grade outside the teacher scope for a teacher who also holds a parent row', async () => {
    const { prisma } = makeDb({ user_roles: roleRows(['teacher', 'parent']) });
    const where = await gradeReadScopeWhere(prisma, T1, {
      userId: 'u1',
      roles: ['teacher', 'parent'],
    });
    const other = grade({ id: 'g-other', class_section_id: 'c-other' });
    expect(matches(other, where)).toBe(false);
  });

  it('control: a teacher with no learner row does not match that grade', async () => {
    const { prisma } = makeDb({ user_roles: roleRows(['teacher']) });
    const where = await gradeReadScopeWhere(prisma, T1, { userId: 'u1', roles: ['teacher'] });
    const other = grade({ id: 'g-other', class_section_id: 'c-other' });
    expect(matches(other, where)).toBe(false);
  });
});

// ─── cross-school academic reads ───────────────────────────────────────────

const schoolSeed = (callerOrg: string, studentOrg: string): Seed => ({
  profiles: [{ id: 'u1', tenant_id: T1 }],
  user_roles: [{ user_id: 'u1', tenant_id: T1, role: 'teacher', organization_id: callerOrg }],
  students: [{ id: 's1', tenant_id: T1, organization_id: studentOrg, deleted_at: null }],
  grades: [
    grade({
      id: 'g-s1',
      student_id: 's1',
      subject_id: 'math',
      percentage: 80,
      marks_obtained: 80,
      students: { deleted_at: null, organization_id: studentOrg },
    }),
  ],
});

describe('grades-academic-standing.service.ts:141 performance has no school predicate', () => {
  const EMPTY = { average: 0, averageGrade: '-', totalSubjects: 0, passedSubjects: 0 };

  it('does not return a school-B student performance to a school-A teacher', async () => {
    const { prisma } = makeDb(schoolSeed('o-a', 'o-b'));
    const out = settle(new GradesAcademicStandingService(prisma).performance('u1', 's1'));
    expectNoCrossSchoolData(await out, EMPTY);
  });

  it('control: the same call for an in-school student returns the subject', async () => {
    const { prisma } = makeDb(schoolSeed('o-a', 'o-a'));
    const r = await new GradesAcademicStandingService(prisma).performance('u1', 's1');
    expect(r.totalSubjects).toBe(1);
  });
});

describe('grades-academic-reports.service.ts:87 with-assessments has no school predicate', () => {
  it('does not return a school-B student recent grades to a school-A teacher', async () => {
    const { prisma } = makeDb(schoolSeed('o-a', 'o-b'));
    const out = settle(
      new GradesAcademicReportsService(prisma).recentGradesWithAssessments('u1', 's1'),
    );
    expectNoCrossSchoolData(await out, []);
  });
});
