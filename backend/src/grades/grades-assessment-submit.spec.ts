import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { validate } from 'class-validator';
import { GradesSubmissionService } from './grades-submission.service';
import { SubmitAssessmentGradesDto } from './dto/submit-assessment-grades.dto';
import { assertCanMutateAssessment } from '../assessments/assessment-ownership';

// BP-GRADE-SUBMIT-001 / FR-006 / US-01.6 (CTO answer 3). A teacher submits one
// assessment's grade draft to the configured next review state ('submitted').
// The fake Prisma applies the caller's real tenant and school predicates, so a
// sibling school or another tenant finds nothing, and every write is a
// compare-and-set that the fake evaluates the way the database does.
jest.mock('../assessments/assessment-ownership', () => ({
  ...jest.requireActual('../assessments/assessment-ownership'),
  assertCanMutateAssessment: jest.fn(async () => undefined),
}));
jest.mock('../common/organization-scope.helper', () => ({
  ...jest.requireActual('../common/organization-scope.helper'),
  resolveActorCapabilityOrganizationScope: jest.fn(async () => ({
    tenantWide: false,
    organizationIds: ['school-a'],
  })),
}));

const T = new Date('2026-11-09T10:00:00.000Z');
const LATER = new Date('2026-11-09T11:00:00.000Z');
const ASSESSMENT_ID = 'a1';
const CLASS_ID = 'c1';
const TERM_ID = 'term1';

type Row = Record<string, any>;

function baseAssessment(over: Row = {}): Row {
  return {
    id: ASSESSMENT_ID,
    tenant_id: 't1',
    class_section_id: CLASS_ID,
    subject_id: 'sub1',
    term_id: TERM_ID,
    status: 'draft',
    updated_at: T,
    deleted_at: null,
    classes: { organization_id: 'school-a' },
    ...over,
  };
}

function gradeRow(studentId: string, over: Row = {}): Row {
  return {
    id: `g-${studentId}`,
    tenant_id: 't1',
    assessment_id: ASSESSMENT_ID,
    student_id: studentId,
    updated_at: T,
    deleted_at: null,
    verified_at: null,
    verified_by: null,
    ...over,
  };
}

function enrolment(studentId: string, over: Row = {}): Row {
  return {
    tenant_id: 't1',
    student_id: studentId,
    deleted_at: null,
    status: 'enrolled',
    term_id: TERM_ID,
    class_sections: { tenant_id: 't1', class_id: CLASS_ID },
    ...over,
  };
}

function setup(opts: {
  assessment?: Row;
  grades?: Row[];
  enrolments?: Row[];
  revisions?: Row[];
  casCount?: number;
}) {
  const assessment = opts.assessment ?? baseAssessment();
  const grades = opts.grades ?? [];
  const enrolments = opts.enrolments ?? [];
  const revisions = opts.revisions ?? [];

  const assessmentsFindFirst = jest.fn(async ({ where }: { where: Row }) => {
    if (
      where.id !== assessment.id ||
      where.tenant_id !== assessment.tenant_id
    ) {
      return null;
    }
    const schoolIn = where.AND?.[0]?.classes?.is?.organization_id?.in;
    if (schoolIn && !schoolIn.includes(assessment.classes.organization_id)) {
      return null;
    }
    return assessment;
  });

  const updateMany = jest.fn(
    async ({ where, data }: { where: Row; data: Row }) => {
      if (opts.casCount !== undefined) {
        if (opts.casCount === 0) return { count: 0 };
      }
      const matches =
        where.id === assessment.id &&
        where.tenant_id === assessment.tenant_id &&
        where.updated_at?.getTime() === assessment.updated_at.getTime() &&
        where.status === assessment.status;
      if (!matches) return { count: 0 };
      Object.assign(assessment, data);
      return { count: 1 };
    },
  );

  const tx = {
    assessments: { updateMany },
    grades: {
      findMany: jest.fn(
        async ({ where, take }: { where: Row; take?: number }) =>
          grades
            .filter(
              (g) =>
                g.tenant_id === where.tenant_id &&
                g.assessment_id === where.assessment_id &&
                g.deleted_at === null,
            )
            .slice(0, take ?? Infinity),
      ),
    },
    student_enrollments: {
      findMany: jest.fn(
        async ({ where, take }: { where: Row; take?: number }) =>
          enrolments
            .filter(
              (e) =>
                e.tenant_id === where.tenant_id &&
                e.deleted_at === null &&
                where.status.in.includes(e.status) &&
                e.class_sections.class_id === where.class_sections.class_id &&
                (e.term_id === null || e.term_id === where.OR[0].term_id),
            )
            .slice(0, take ?? Infinity),
      ),
    },
    grade_revisions: {
      findFirst: jest.fn(async ({ where }: { where: Row }) => {
        const ids: string[] = where.grade_id.in;
        return (
          revisions.find(
            (r) =>
              r.tenant_id === where.tenant_id &&
              r.status === where.status &&
              ids.includes(r.grade_id),
          ) ?? null
        );
      }),
    },
  };

  const prisma = {
    assessments: { findFirst: assessmentsFindFirst },
    $transaction: jest.fn(async (fn: (c: unknown) => unknown) => fn(tx)),
  };
  const audit = { log: jest.fn(), logAwait: jest.fn(async () => undefined) };
  const service = new GradesSubmissionService(prisma as never, audit as never);
  return {
    service,
    prisma,
    tx,
    audit,
    assessment,
    updateMany,
    assessmentsFindFirst,
  };
}

const CALLER = { userId: 'teacher-1', roles: ['teacher'] };
const INTENT = '5d1f0e2a-6c1b-4a8e-9b1f-2f3a4b5c6d7e';
const SUBMIT = (over: Partial<SubmitAssessmentGradesDto> = {}) =>
  ({
    intent_id: INTENT,
    base_version: T.toISOString(),
    grades_base_version: T.toISOString(),
    ...over,
  }) as SubmitAssessmentGradesDto;

const LEARNERS = ['s1', 's2'];

describe('BP-GRADE-SUBMIT-001 submit one assessment draft to the next review state', () => {
  it('moves a complete draft to submitted by compare-and-set and never approves it', async () => {
    const { service, updateMany, assessment, audit } = setup({
      grades: LEARNERS.map((s) => gradeRow(s)),
      enrolments: LEARNERS.map((s) => enrolment(s)),
    });

    const result = await service.submitAssessment(
      ASSESSMENT_ID,
      't1',
      SUBMIT(),
      CALLER,
    );

    expect(updateMany).toHaveBeenCalledTimes(1);
    const data = updateMany.mock.calls[0][0].data;
    expect(data).toMatchObject({
      status: 'submitted',
      workflow_status: 'submitted',
    });
    expect(data).not.toHaveProperty('verified_at');
    expect(data).not.toHaveProperty('verified_by');
    expect(assessment.status).toBe('submitted');
    expect(result).toMatchObject({ id: ASSESSMENT_ID, status: 'submitted' });
    expect(audit.log).not.toHaveBeenCalled();
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
  });

  it('writes the submit audit inside the submit transaction, never after commit', async () => {
    const { service, audit, tx, prisma } = setup({
      grades: LEARNERS.map((s) => gradeRow(s)),
      enrolments: LEARNERS.map((s) => enrolment(s)),
    });

    await service.submitAssessment(ASSESSMENT_ID, 't1', SUBMIT(), CALLER);

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 't1',
        userId: 'teacher-1',
        action: 'UPDATE',
        resourceType: 'Grade',
        resourceId: ASSESSMENT_ID,
        changes: {
          operation: 'submit',
          previousStatus: 'draft',
          newStatus: 'submitted',
        },
      }),
      { tx },
    );
  });

  it('a failed submit audit write fails the whole submit instead of leaving an unrecorded status change', async () => {
    const { service, audit, assessment } = setup({
      grades: LEARNERS.map((s) => gradeRow(s)),
      enrolments: LEARNERS.map((s) => enrolment(s)),
    });
    audit.logAwait.mockRejectedValueOnce(new Error('audit store down'));

    await expect(
      service.submitAssessment(ASSESSMENT_ID, 't1', SUBMIT(), CALLER),
    ).rejects.toThrow('audit store down');
    expect(audit.log).not.toHaveBeenCalled();
    // The fake transaction has no rollback; the real Serializable transaction rolls
    // the claimed status back when the awaited audit write throws.
    expect(assessment.status).toBe('submitted');
  });

  it('asks the teaching-assignment check for the caller before any write', async () => {
    const { service, prisma } = setup({
      grades: LEARNERS.map((s) => gradeRow(s)),
      enrolments: LEARNERS.map((s) => enrolment(s)),
    });

    await service.submitAssessment(ASSESSMENT_ID, 't1', SUBMIT(), CALLER);

    expect(assertCanMutateAssessment).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({ id: ASSESSMENT_ID }),
      't1',
      'teacher-1',
      ['teacher'],
    );
  });

  it('refuses a stale assessment base with a typed 409 carrying the current version, and writes nothing', async () => {
    const { service, updateMany, assessment } = setup({
      assessment: baseAssessment({ updated_at: LATER }),
      grades: LEARNERS.map((s) => gradeRow(s)),
      enrolments: LEARNERS.map((s) => enrolment(s)),
    });

    const error = await service
      .submitAssessment(
        ASSESSMENT_ID,
        't1',
        SUBMIT({ base_version: T.toISOString() }),
        CALLER,
      )
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).getResponse()).toMatchObject({
      code: 'GRADE.STALE_BASE_VERSION',
      current_version: LATER.toISOString(),
    });
    expect(updateMany).not.toHaveBeenCalled();
    expect(assessment.status).toBe('draft');
  });

  it('refuses when a grade changed after the reviewed grade base, and writes nothing', async () => {
    const { service, updateMany } = setup({
      grades: [gradeRow('s1', { updated_at: LATER }), gradeRow('s2')],
      enrolments: LEARNERS.map((s) => enrolment(s)),
    });

    await expect(
      service.submitAssessment(
        ASSESSMENT_ID,
        't1',
        SUBMIT({ grades_base_version: T.toISOString() }),
        CALLER,
      ),
    ).rejects.toMatchObject({
      response: {
        code: 'GRADE.STALE_BASE_VERSION',
        current_version: LATER.toISOString(),
      },
    });
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('refuses when an enrolled learner has no grade, names no learner, and writes nothing', async () => {
    const { service, updateMany } = setup({
      grades: [gradeRow('s1')],
      enrolments: LEARNERS.map((s) => enrolment(s)),
    });

    const error = await service
      .submitAssessment(ASSESSMENT_ID, 't1', SUBMIT(), CALLER)
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect((error as UnprocessableEntityException).getResponse()).toMatchObject(
      {
        code: 'GRADE.INCOMPLETE',
        missing_count: 1,
      },
    );
    expect(JSON.stringify(error)).not.toContain('s2');
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('refuses while a correction is pending on a grade of the assessment (concurrent correction)', async () => {
    const { service, updateMany } = setup({
      grades: LEARNERS.map((s) => gradeRow(s)),
      enrolments: LEARNERS.map((s) => enrolment(s)),
      revisions: [{ tenant_id: 't1', grade_id: 'g-s2', status: 'PENDING' }],
    });

    await expect(
      service.submitAssessment(ASSESSMENT_ID, 't1', SUBMIT(), CALLER),
    ).rejects.toMatchObject({
      response: { code: 'GRADE.CORRECTION_PENDING' },
    });
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('collapses a replay: a second submit after the first is refused and creates no second effect', async () => {
    const { service, updateMany, audit } = setup({
      grades: LEARNERS.map((s) => gradeRow(s)),
      enrolments: LEARNERS.map((s) => enrolment(s)),
    });

    await service.submitAssessment(ASSESSMENT_ID, 't1', SUBMIT(), CALLER);
    const replay = await service
      .submitAssessment(ASSESSMENT_ID, 't1', SUBMIT(), CALLER)
      .catch((e: unknown) => e);

    expect(replay).toBeInstanceOf(ConflictException);
    expect((replay as ConflictException).getResponse()).toMatchObject({
      code: 'GRADE.SUBMISSION_ALREADY_SUBMITTED',
    });
    expect(updateMany).toHaveBeenCalledTimes(1);
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
  });

  it('refuses a plain teacher submitting an assessment already verified by the HOD', async () => {
    const { service, updateMany } = setup({
      assessment: baseAssessment({ status: 'verified' }),
      grades: LEARNERS.map((s) => gradeRow(s)),
      enrolments: LEARNERS.map((s) => enrolment(s)),
    });

    await expect(
      service.submitAssessment(ASSESSMENT_ID, 't1', SUBMIT(), CALLER),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('a lost race on the compare-and-set is a 409 and records no audit entry', async () => {
    const { service, audit } = setup({
      grades: LEARNERS.map((s) => gradeRow(s)),
      enrolments: LEARNERS.map((s) => enrolment(s)),
      casCount: 0,
    });

    await expect(
      service.submitAssessment(ASSESSMENT_ID, 't1', SUBMIT(), CALLER),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('refuses an assessment with no cohort class rather than passing an empty completeness check', async () => {
    const { service, updateMany } = setup({
      assessment: baseAssessment({ class_section_id: null }),
      grades: [],
      enrolments: [],
    });

    await expect(
      service.submitAssessment(ASSESSMENT_ID, 't1', SUBMIT(), CALLER),
    ).rejects.toMatchObject({ response: { code: 'GRADE.COHORT_EMPTY' } });
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('sibling school: a caller scoped to school-a cannot submit school-b, the query carries the school predicate, and nothing is written', async () => {
    const { service, updateMany, assessmentsFindFirst } = setup({
      assessment: baseAssessment({ classes: { organization_id: 'school-b' } }),
      grades: LEARNERS.map((s) => gradeRow(s)),
      enrolments: LEARNERS.map((s) => enrolment(s)),
    });

    await expect(
      service.submitAssessment(ASSESSMENT_ID, 't1', SUBMIT(), CALLER),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(assessmentsFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 't1',
          AND: [{ classes: { is: { organization_id: { in: ['school-a'] } } } }],
        }),
      }),
    );
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("second tenant: another tenant's assessment is not found for this caller and nothing is written", async () => {
    const { service, updateMany } = setup({
      assessment: baseAssessment({ tenant_id: 't2' }),
      grades: LEARNERS.map((s) => gradeRow(s)),
      enrolments: LEARNERS.map((s) => enrolment(s)),
    });

    await expect(
      service.submitAssessment(ASSESSMENT_ID, 't1', SUBMIT(), CALLER),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(updateMany).not.toHaveBeenCalled();
  });
});

describe('SubmitAssessmentGradesDto requires an intent and both review bases', () => {
  it('refuses a submit that names no intent or base versions', async () => {
    const errors = await validate(
      Object.assign(new SubmitAssessmentGradesDto(), {}),
    );
    const props = errors.map((e) => e.property);
    expect(props).toEqual(
      expect.arrayContaining([
        'intent_id',
        'base_version',
        'grades_base_version',
      ]),
    );
  });

  it('refuses an intent_id that is not a UUID', async () => {
    const errors = await validate(
      Object.assign(new SubmitAssessmentGradesDto(), {
        intent_id: 'invoice-123',
        base_version: T.toISOString(),
        grades_base_version: T.toISOString(),
      }),
    );
    expect(errors.map((e) => e.property)).toEqual(['intent_id']);
  });

  it('accepts a submit that names an intent and both versions it reviewed', async () => {
    const errors = await validate(
      Object.assign(new SubmitAssessmentGradesDto(), {
        intent_id: INTENT,
        base_version: T.toISOString(),
        grades_base_version: T.toISOString(),
      }),
    );
    expect(errors).toHaveLength(0);
  });
});
