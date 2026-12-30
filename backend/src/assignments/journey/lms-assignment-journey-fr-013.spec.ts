import { LmsAssignmentModelSubmitDto } from '../../lms/dto/lms-assignment-model.dto';
// DC-1: the journey submit path is the Feature 65 attempt model's.
import { LmsAttemptSubmitService } from '../../lms/lms-attempt-submit.service';
import {
  buildFakePrisma,
  seedPublishedAssignment,
} from '../../lms/lms-model-fake-prisma.spec-helper';

const TENANT = 'tenant-1';
const ASSIGNMENT = 'asg-1';
const INTENT = '00000000-0000-4000-8000-000000000001';

/** Attempt-model tables the submit path reads or writes. */
const SCOPED_MODELS = [
  'lms_assignment_policy_versions',
  'lms_assignment_attempts',
  'lms_attempt_versions',
  'lms_submission_receipts',
  'lms_lateness_facts',
] as const;

type Call = [
  { where?: Record<string, unknown>; data?: Record<string, unknown> },
];

describe('FR-013 explicit tenant, school leaf and resource predicates', () => {
  beforeEach(() =>
    jest.useFakeTimers({
      now: new Date('2026-11-20T10:30:00Z'),
      doNotFake: ['nextTick', 'setImmediate'],
    }),
  );
  afterEach(() => jest.useRealTimers());

  it('every journey read and write on the submit path carries tenant and resource', async () => {
    const { prisma, tables } = buildFakePrisma();
    seedPublishedAssignment(tables);
    await new LmsAttemptSubmitService(prisma as never).submit(
      'u-student',
      ASSIGNMENT,
      { intent_id: INTENT, text: 'w' } as never,
      'idem-1',
    );
    expect(
      tables.lms_assignments.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ id: ASSIGNMENT, tenant_id: TENANT });
    // The learner is resolved inside the tenant from the session subject.
    expect(tables.students.findFirst.mock.calls[0][0].where).toMatchObject({
      profile_id: 'u-student',
      tenant_id: TENANT,
    });
    let checked = 0;
    for (const model of SCOPED_MODELS) {
      const t = tables[model] as unknown as Record<
        string,
        jest.Mock | undefined
      >;
      for (const method of [
        'findFirst',
        'findFirstOrThrow',
        'findMany',
        'count',
        'updateMany',
        'update',
      ]) {
        for (const [args] of (t[method]?.mock.calls ?? []) as Call[]) {
          expect(args.where?.tenant_id).toBe(TENANT);
          if (args.where && !('intent_id' in args.where)) {
            expect(args.where.assignment_id).toBe(ASSIGNMENT);
          }
          checked += 1;
        }
      }
      for (const [args] of (t.create?.mock.calls ?? []) as Call[]) {
        expect(args.data).toMatchObject({
          tenant_id: TENANT,
          assignment_id: ASSIGNMENT,
        });
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThanOrEqual(10);
    // The school leaf is bound on the audit fact of the write.
    expect(tables.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      school_id: 'school-x',
    });
  });

  it('the learner identity cannot come from the body', () => {
    const dto = new LmsAssignmentModelSubmitDto();
    for (const key of [
      'student_id',
      'studentId',
      'tenant_id',
      'organization_id',
    ]) {
      expect(key in dto).toBe(false);
    }
  });
});
