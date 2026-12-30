import { LmsAssignmentLatenessFacts } from './lms-assignment-lateness-facts.helper';
import {
  ATTEMPT,
  ORG,
  OTHER_ORG,
  TEACHER,
  TENANT,
  VERSION,
  asPrisma,
  codeOf,
  journeyPrismaMock,
  withAssignment,
  withScopedAttempt,
  withStaffAssignment,
} from './lms-assignment-journey.spec-helper';

let mockGranted = true;
jest.mock(
  '../../common/capabilities/lms-assignment-journey.capabilities',
  () => {
    const actual = jest.requireActual(
      '../../common/capabilities/lms-assignment-journey.capabilities',
    );
    return {
      ...actual,
      journeyCapabilitiesForRoles: () =>
        mockGranted
          ? new Set(Object.values(actual.LMS_JOURNEY_CAPABILITY))
          : new Set(),
    };
  },
);

function fact(version: number, review: string, outcome: string | null) {
  return {
    id: `00000000-0000-4000-8000-0000000001${version}0`,
    fact_version: version,
    receipt_at: new Date('2026-11-02T09:00:00Z'),
    school_local_receipt: '2026-11-02 12:00 EAT',
    version_id: VERSION,
    extension_version: null,
    classification: 'LATE',
    review_state: review,
    review_outcome: outcome,
    reason_code: outcome ? 'SICK_NOTE' : null,
    created_at: new Date('2026-11-02T09:00:01Z'),
  };
}

function setup(org = ORG) {
  const prisma = journeyPrismaMock();
  withAssignment(prisma);
  withStaffAssignment(prisma);
  withScopedAttempt(prisma, { org }); // DC-1: feature 65 attempt row
  prisma.assignment_lateness_facts.findMany.mockResolvedValue([
    fact(2, 'REVIEWED', 'ACCEPT'),
    fact(1, 'OPEN', null),
  ]);
  prisma.assignment_versions.findMany.mockResolvedValue([
    { id: VERSION, version_no: 1 },
  ]);
  return { prisma, facts: new LmsAssignmentLatenessFacts(asPrisma(prisma)) };
}

describe('US-64.4 staff read lateness facts with originals retained', () => {
  beforeEach(() => {
    mockGranted = true;
  });

  it('returns every fact version newest first, scoped to tenant and school leaf, without the decider', async () => {
    const { prisma, facts } = setup();
    const page = await facts.list(TENANT, TEACHER, ATTEMPT, { limit: 100 });
    expect(page.data.map((f) => f.factVersion)).toEqual([2, 1]);
    expect(page.data[1]).toMatchObject({
      reviewState: 'OPEN',
      reviewOutcome: null,
      versionNo: 1,
    });
    expect(page.data[0]).not.toHaveProperty('decidedBy');
    expect(page.nextCursor).toBeNull();
    const where =
      prisma.assignment_lateness_facts.findMany.mock.calls[0][0].where;
    expect(where).toEqual({
      tenant_id: TENANT,
      organization_id: ORG,
      attempt_id: ATTEMPT,
    });
  });

  it('answers not found for an attempt in another school leaf', async () => {
    const { prisma, facts } = setup(OTHER_ORG);
    expect(await codeOf(facts.list(TENANT, TEACHER, ATTEMPT, {}))).toBe(
      'LMS.ASSIGNMENT.NOT_FOUND',
    );
    expect(prisma.assignment_lateness_facts.findMany).not.toHaveBeenCalled();
  });

  it('denies a staff member without the lateness review capability (deny by default)', async () => {
    mockGranted = false;
    const { prisma, facts } = setup();
    expect(await codeOf(facts.list(TENANT, TEACHER, ATTEMPT, {}))).toBe(
      'LMS.ASSIGNMENT.CAPABILITY_REQUIRED',
    );
    expect(prisma.assignment_lateness_facts.findMany).not.toHaveBeenCalled();
  });
});
