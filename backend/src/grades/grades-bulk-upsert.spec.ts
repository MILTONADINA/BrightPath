/**
 * Regression specs for three findings in GradesUpsertService.bulkUpsert
 * (grades-upsert.service.ts). The assertions are the ones from
 * grades-convergence.repro.spec.ts, moved here unchanged.
 *
 *   137  upsert selector had no tenant_id             -> INV-TENANCY-001
 *   164  re-save kept the derived letter and points   -> INV-DATA-008
 *   169  restored tombstone kept its verifier stamp   -> INV-DATA-009
 *
 * The fake is predicate-faithful for upsert: it matches on the full where,
 * tenant_id included, and throws a unique violation when a create would land
 * on a slot another row holds. The repro's fake matches upsert on the composite
 * key alone, which is why it cannot show a cross-tenant write.
 */
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGradeDto } from './dto/create-grade.dto';
import { GradesUpsertService } from './grades-upsert.service';

// Lock and marks helpers are not under test; the bulk write's own predicates are.
jest.mock('./grades-assessment-write-lock.helper', () => ({
  assertAssessmentsAcceptGradeWrites: jest.fn(
    async () => new Map<string, number>(),
  ),
  // FR-006: write paths read the locked exact maximum through this export.
  lockAssessmentsForGradeWrites: jest.fn(
    async () => new Map<string, { exact: unknown; legacy: number }>(),
  ),
}));
jest.mock('./grades-marks-guard.helper', () => ({
  assertGradeMarksWithinAssessmentMax: jest.fn(async () => null),
  resolveAssessmentMaxByAssessment: jest.fn(
    async () => new Map<string, number | null>(),
  ),
}));

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

const T1 = 't1';
const T2 = 't2';
const COMPOSITE = 'student_id_subject_id_assessment_id_term_id';

// Predicate evaluator: AND, OR, equality, and { not: null | value }.
function matches(row: Row, where: Where): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'AND') return (cond as Where[]).every((w) => matches(row, w));
    if (key === 'OR') return (cond as Where[]).some((w) => matches(row, w));
    const value = row[key] ?? null;
    if (cond !== null && typeof cond === 'object') {
      if ('not' in cond) {
        const not = (cond as { not: unknown }).not;
        return not === null ? value !== null : value !== not;
      }
      throw new Error(`fixture: unsupported condition on ${key}`);
    }
    return value === cond;
  });
}

function makeDb(seed: { grades?: Row[]; grading_systems?: Row[] }) {
  const grades: Row[] = [...(seed.grades ?? [])];
  const systems: Row[] = [...(seed.grading_systems ?? [])];
  let seq = 0;
  // Prisma leaves a field unchanged when its value in `data` is undefined.
  const applyData = (row: Row, data: Row): void => {
    for (const [k, v] of Object.entries(data)) if (v !== undefined) row[k] = v;
  };

  const gradesModel = {
    findFirst: async ({ where }: { where: Where }) =>
      grades.find((r) => matches(r, where)) ?? null,
    // Predicate-faithful pre-read used by the bulk save's created-vs-updated check.
    findMany: async ({ where, take }: { where: Where; take?: number }) => {
      const hits = grades.filter((r) => matches(r, where));
      return take === undefined ? hits : hits.slice(0, take);
    },
    create: async ({ data }: { data: Row }) => {
      const row = { id: `g-${++seq}`, ...data };
      grades.push(row);
      return row;
    },
    update: async ({ where, data }: { where: Where; data: Row }) => {
      const hit = grades.find((r) => matches(r, where));
      if (!hit) {
        throw new Error(`fixture: no grade matches ${JSON.stringify(where)}`);
      }
      applyData(hit, data);
      return hit;
    },
    upsert: async ({
      where,
      create,
      update,
    }: {
      where: Where & { [COMPOSITE]: Where };
      create: Row;
      update: Row;
    }) => {
      const { [COMPOSITE]: slot, ...scope } = where;
      const hit = grades.find((r) => matches(r, { ...slot, ...scope }));
      if (hit) {
        applyData(hit, update);
        return hit;
      }
      // A create onto a slot another row holds fails on the unique key.
      if (grades.some((r) => matches(r, slot))) {
        throw new Error(
          'P2002: unique constraint failed on (student_id, subject_id, assessment_id, term_id)',
        );
      }
      const row = { id: `g-${++seq}`, ...create };
      grades.push(row);
      return row;
    },
  };

  const gradingSystemsModel = {
    findFirst: async ({ where }: { where: Where }) =>
      systems.find((r) => matches(r, where)) ?? null,
    findMany: async ({ where, take }: { where: Where; take?: number }) => {
      const hits = systems.filter((r) => matches(r, where));
      return take === undefined ? hits : hits.slice(0, take);
    },
  };

  // FR-016: the write resolves each row's school leaf from its owning class.
  const classSectionsModel = {
    findFirst: async ({ where }: { where: Where }) => ({
      id: where.id,
      classes: { organization_id: 'school-fixture' },
      programs: null,
    }),
  };

  const client = {
    grades: gradesModel,
    grading_systems: gradingSystemsModel,
    class_sections: classSectionsModel,
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(client),
  };
  return { prisma: client as unknown as PrismaService, grades };
}

const auditSpy = () => {
  const log = jest.fn();
  return { audit: { log } as unknown as AuditService };
};

const settle = (
  p: Promise<unknown>,
): Promise<{ ok: unknown } | { err: unknown }> =>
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

describe('bulkUpsert writes only within the caller tenant (INV-TENANCY-001)', () => {
  it('does not write a row that belongs to another tenant', async () => {
    const foreign = grade({ id: 'g-t2', tenant_id: T2, marks_obtained: 40 });
    const { prisma } = makeDb({ grades: [foreign] });
    const { audit } = auditSpy();
    const outcome = await settle(
      new GradesUpsertService(prisma, audit).bulkUpsert(
        [dto({ marks_obtained: 95 })],
        'u1',
      ),
    );
    expect(foreign.marks_obtained).toBe(40);
    // The create lands on a slot the other tenant holds, so the write is refused.
    expect('err' in outcome).toBe(true);
  });

  it('control: a same-tenant row with the same key is updated in place', async () => {
    const own = grade({ id: 'g-t1', tenant_id: T1, marks_obtained: 40 });
    const { prisma, grades } = makeDb({ grades: [own] });
    const { audit } = auditSpy();
    await new GradesUpsertService(prisma, audit).bulkUpsert(
      [dto({ marks_obtained: 95 })],
      'u1',
    );
    expect(own.marks_obtained).toBe(95);
    expect(grades).toHaveLength(1);
  });

  it('the created-vs-updated pre-read never reads another tenant row (grades-F1, INV-TENANCY-002)', async () => {
    const foreign = grade({ id: 'g-t2', tenant_id: T2, marks_obtained: 40 });
    const { prisma } = makeDb({ grades: [foreign] });
    const preRead = jest.spyOn(prisma.grades, 'findMany');
    const { audit } = auditSpy();
    await settle(
      new GradesUpsertService(prisma, audit).bulkUpsert(
        [dto({ marks_obtained: 95 })],
        'u1',
      ),
    );
    expect(preRead).toHaveBeenCalled();
    const read = (
      await Promise.all(preRead.mock.results.map((result) => result.value))
    ).flat();
    expect(read).not.toContainEqual(expect.objectContaining({ tenant_id: T2 }));
  });
});

describe('bulkUpsert recomputes derived fields on every write (INV-DATA-008)', () => {
  it('does not keep the previous letter or points after a bulk re-save changes the marks', async () => {
    const row = grade({
      id: 'g-bl',
      marks_obtained: 40,
      letter_grade: 'D',
      points: 1,
    });
    const { prisma } = makeDb({ grades: [row] });
    const { audit } = auditSpy();
    await new GradesUpsertService(prisma, audit).bulkUpsert(
      [dto({ marks_obtained: 95 })],
      'u1',
    );
    expect(row.marks_obtained).toBe(95);
    expect(row.letter_grade).not.toBe('D');
    expect(row.points).not.toBe(1);
  });

  it('control: the tenant grade scale sets the letter of a re-save; omitted points are stored as null', async () => {
    const row = grade({
      id: 'g-scale',
      marks_obtained: 40,
      letter_grade: 'D',
      points: 1,
    });
    const { prisma } = makeDb({
      grades: [row],
      grading_systems: [
        {
          tenant_id: T1,
          is_active: true,
          is_default: true,
          grade_ranges: [
            { letter: 'A', min_score: 50, points: 5 },
            { letter: 'F', min_score: 0, points: 0 },
          ],
        },
      ],
    });
    const { audit } = auditSpy();
    await new GradesUpsertService(prisma, audit).bulkUpsert(
      [dto({ marks_obtained: 95 })],
      'u1',
    );
    expect(row.letter_grade).toBe('A');
    expect(row.points).toBeNull();
  });
});

describe('bulkUpsert does not keep a verifier stamp on a restored tombstone (INV-DATA-009)', () => {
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
      new GradesUpsertService(prisma, audit).bulkUpsert(
        [dto({ marks_obtained: 90 })],
        'u1',
      ),
    );
    if ('ok' in outcome) {
      expect(row.marks_obtained).toBe(90);
      expect(row.verified_at).toBeNull();
      expect(row.verified_by).toBeNull();
    }
  });

  it('control: an unverified tombstone is restored with the new marks', async () => {
    const row = grade({
      id: 'g-ut',
      marks_obtained: 60,
      letter_grade: 'C',
      points: 2,
      deleted_at: new Date('2026-10-02'),
    });
    const { prisma } = makeDb({ grades: [row] });
    const { audit } = auditSpy();
    const outcome = await settle(
      new GradesUpsertService(prisma, audit).bulkUpsert(
        [dto({ marks_obtained: 90 })],
        'u1',
      ),
    );
    expect('ok' in outcome).toBe(true);
    expect(row.marks_obtained).toBe(90);
    expect(row.deleted_at).toBeNull();
  });
});
