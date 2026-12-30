import { Prisma } from '@prisma/client';
import { LmsAssignmentGraderList } from './lms-assignment-grader-list.helper';
import type { LmsJourneyFileStatePort } from './lms-assignment-file-state.port';
import {
  ASSIGNMENT,
  ATTEMPT,
  LEARNER,
  ORG,
  RESULT,
  STUDENT,
  TEACHER,
  TENANT,
  VERSION,
  asPrisma,
  codeOf,
  journeyPrismaMock,
  withAssignment,
  withStaffAssignment,
} from './lms-assignment-journey.spec-helper';

const FILE = '00000000-0000-4000-8000-0000000000f1';
const mockGrant = { held: false };

jest.mock(
  '../../common/capabilities/lms-assignment-journey.capabilities',
  () => {
    const actual = jest.requireActual(
      '../../common/capabilities/lms-assignment-journey.capabilities',
    );
    return {
      ...actual,
      journeyCapabilitiesForRoles: () =>
        mockGrant.held
          ? new Set([actual.LMS_JOURNEY_CAPABILITY.GRADE])
          : new Set(),
    };
  },
);

function setup() {
  const prisma = journeyPrismaMock();
  withAssignment(prisma);
  const files: LmsJourneyFileStatePort = {
    statesFor: jest.fn().mockResolvedValue(new Map([[FILE, 'SCANNING']])),
  };
  return {
    prisma,
    files,
    list: new LmsAssignmentGraderList(asPrisma(prisma), files),
  };
}

function grantGrade() {
  mockGrant.held = true;
}

/**
 * DC-1: one feature 65 attempt (lms_assignment_attempts) bound to policy version 3, with its
 * receipt (lms_submission_receipts), current attempt version's file (lms_attempt_versions), the
 * policy version's bound (lms_assignment_policy_versions) and the journey's reviewed lateness.
 */
function withOneAttempt(prisma: ReturnType<typeof journeyPrismaMock>) {
  prisma.lms_assignment_attempts.findMany.mockResolvedValue([
    {
      id: ATTEMPT,
      attempt_no: 2,
      policy_version: 3,
      student_id: STUDENT,
      state: 'submitted',
    },
  ]);
  prisma.students.findMany.mockResolvedValue([
    {
      id: STUDENT,
      first_name: 'Amina',
      last_name: 'Okoro',
      preferred_name: null,
      profile_id: LEARNER,
    },
  ]);
  prisma.lms_assignment_policy_versions.findFirst.mockResolvedValue({
    id: VERSION,
    max_score: new Prisma.Decimal(20),
  });
  prisma.lms_submission_receipts.findFirst.mockResolvedValue({
    received_at: new Date('2026-11-02T10:00:00Z'),
  });
  prisma.lms_attempt_versions.findFirst.mockResolvedValue({ file_id: FILE });
  prisma.assignment_lateness_facts.findFirst.mockResolvedValue({
    classification: 'WITHIN_EXTENSION',
  });
  prisma.assignment_results.findFirst.mockResolvedValue({
    id: RESULT,
    result_version: 4,
  });
}

afterEach(() => {
  mockGrant.held = false;
});

describe('FR-008 / US-64.3 grader attempt list', () => {
  it('a stale or absent staff assignment answers the neutral 404 and reads no attempt', async () => {
    const { prisma, list } = setup();
    grantGrade();
    expect(await codeOf(list.list(TENANT, TEACHER, ASSIGNMENT, {}))).toBe(
      'LMS.ASSIGNMENT.NOT_FOUND',
    );
    expect(prisma.lms_assignment_attempts.findMany).not.toHaveBeenCalled();
  });

  it('a revoked grant answers the same 404, never 403', async () => {
    const { prisma, list } = setup();
    withStaffAssignment(prisma);
    expect(await codeOf(list.list(TENANT, TEACHER, ASSIGNMENT, {}))).toBe(
      'LMS.ASSIGNMENT.NOT_FOUND',
    );
    expect(prisma.lms_assignment_attempts.findMany).not.toHaveBeenCalled();
  });

  it('another school or tenant assignment answers the same 404', async () => {
    const { prisma, list } = setup();
    withStaffAssignment(prisma);
    grantGrade();
    prisma.lms_assignments.findFirst.mockResolvedValue(null);
    expect(await codeOf(list.list(TENANT, TEACHER, ASSIGNMENT, {}))).toBe(
      'LMS.ASSIGNMENT.NOT_FOUND',
    );
  });

  it('predicates tenant, leaf and assignment and caps the page at 100', async () => {
    const { prisma, list } = setup();
    withStaffAssignment(prisma);
    grantGrade();
    await list.list(TENANT, TEACHER, ASSIGNMENT, { limit: 500 });
    const call = prisma.lms_assignment_attempts.findMany.mock.calls[0][0];
    expect(call.where).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      assignment_id: ASSIGNMENT,
    });
    expect(call.take).toBe(101);
  });

  it('returns attempt, version, outcome, lateness, file states, latest result and minimum learner fields', async () => {
    const { prisma, files, list } = setup();
    withStaffAssignment(prisma);
    grantGrade();
    withOneAttempt(prisma);
    const page = await list.list(TENANT, TEACHER, ASSIGNMENT, {});
    expect(page.nextCursor).toBeNull();
    expect(page.data[0]).toEqual({
      attemptId: ATTEMPT,
      attemptNo: 2,
      versionId: VERSION,
      versionNo: 3,
      maxScore: '20',
      outcome: 'submitted',
      receiptAt: '2026-11-02T10:00:00.000Z',
      lateness: 'WITHIN_EXTENSION',
      files: [{ fileId: FILE, state: 'SCANNING' }],
      latestResultId: RESULT,
      latestResultVersion: 4,
      learner: { studentRef: STUDENT, displayName: 'Amina Okoro' },
    });
    expect((files.statesFor as jest.Mock).mock.calls[0][0]).toMatchObject({
      tenantId: TENANT,
      organizationId: ORG,
      ownerPrincipalId: LEARNER,
      fileIds: [FILE],
    });
    expect(prisma.students.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
    });
    for (const model of [
      'lms_assignment_policy_versions',
      'lms_submission_receipts',
      'lms_attempt_versions',
    ] as const) {
      expect(prisma[model].findFirst.mock.calls[0][0].where).toMatchObject({
        tenant_id: TENANT,
        organization_id: ORG,
      });
    }
    expect(
      prisma.lms_submission_receipts.findFirst.mock.calls[0][0].where
        .attempt_id,
    ).toBe(ATTEMPT);
    expect(
      prisma.lms_attempt_versions.findFirst.mock.calls[0][0].where.attempt_id,
    ).toBe(ATTEMPT);
    expect(
      prisma.assignment_results.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      attempt_id: ATTEMPT,
    });
    const studentSelect = prisma.students.findMany.mock.calls[0][0].select;
    expect(Object.keys(studentSelect).sort()).toEqual([
      'first_name',
      'id',
      'last_name',
      'preferred_name',
      'profile_id',
    ]);
  });
});
