// Row BP-ATTENDANCE-CORRECT-001 (FR-010, FR-015; PR #550 finding 4).
// The roster of a committed session shows each learner's CURRENT status: the latest
// accepted correction of that learner's mark. The committed mark itself is history and is
// never rewritten, and the correction is read in the caller's tenant AND school.
import { listSessionRoster } from './attendance-configured-session-read.helper';
import { PrismaService } from '../prisma/prisma.service';
import { resolveAttendanceScope } from './attendance-organization-scope.helper';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';

jest.mock('./attendance-organization-scope.helper', () => ({
  ...jest.requireActual('./attendance-organization-scope.helper'),
  resolveAttendanceScope: jest.fn(),
}));
// OWNER-GRANT-001: the cohort read authority is the grant-store seam.
jest.mock('./attendance-grant-cohort.helper', () => ({
  ...jest.requireActual('./attendance-grant-cohort.helper'),
  resolveGrantedAttendanceCohort: jest.fn(),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const COHORT = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const SESSION = '77777777-7777-4777-8777-777777777777';
/** A current projection grant at the session school (OWNER-GRANT-001). */
const SCHOOL_GRANTS = {
  grants: [
    { organizationId: ORG, role: 'teacher' as const, capability: 'BP-ATTENDANCE-PROJECTION-001' as const },
  ],
};
const LEARNER_A = '88888888-8888-4888-8888-888888888888';
const LEARNER_B = '99999999-9999-4999-8999-999999999999';

function makePrisma(
  marks: Array<{ learner_id: string; status: string }>,
  corrections: unknown[],
) {
  const correctionsFindMany = jest.fn().mockResolvedValue(corrections);
  const prisma = {
    attendance_sessions: {
      findFirst: jest.fn().mockResolvedValue({
        id: SESSION,
        organization_id: ORG,
        cohort_id: COHORT,
      }),
    },
    attendance_session_marks: { findMany: jest.fn().mockResolvedValue(marks) },
    attendance_corrections: { findMany: correctionsFindMany },
  };
  return { prisma: prisma as unknown as PrismaService, correctionsFindMany };
}

describe('BP-ATTENDANCE-CORRECT-001 roster overlays accepted corrections', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (resolveAttendanceScope as jest.Mock).mockResolvedValue({
      tenantId: TENANT,
      organizationId: ORG,
    });
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(ORG);
  });

  it('shows the latest accepted correction as the learner status, not the committed ABSENT', async () => {
    const { prisma } = makePrisma(
      [
        { learner_id: LEARNER_A, status: 'ABSENT' },
        { learner_id: LEARNER_B, status: 'PRESENT' },
      ],
      // Versions out of order on purpose: the latest by version_no must win.
      [
        { learner_id: LEARNER_A, version_no: 3, status: 'EXCUSED' },
        { learner_id: LEARNER_A, version_no: 2, status: 'PRESENT' },
      ],
    );

    const page = await listSessionRoster(
      prisma,
      ACTOR,
      TENANT,
      SCHOOL_GRANTS,
      SESSION,
      {},
    );

    expect(page.data).toEqual([
      { learner_id: LEARNER_A, status: 'EXCUSED' },
      { learner_id: LEARNER_B, status: 'PRESENT' },
    ]);
  });

  it('reads corrections only for this session, in the caller tenant and school', async () => {
    const { prisma, correctionsFindMany } = makePrisma(
      [{ learner_id: LEARNER_A, status: 'ABSENT' }],
      [],
    );

    await listSessionRoster(
      prisma,
      ACTOR,
      TENANT,
      SCHOOL_GRANTS,
      SESSION,
      {},
    );

    expect(correctionsFindMany.mock.calls[0][0].where).toEqual(
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: ORG,
        session_id: SESSION,
        learner_id: { in: [LEARNER_A] },
      }),
    );
  });

  it('keeps the committed mark when no correction exists', async () => {
    const { prisma } = makePrisma(
      [{ learner_id: LEARNER_A, status: 'ABSENT' }],
      [],
    );

    const page = await listSessionRoster(
      prisma,
      ACTOR,
      TENANT,
      SCHOOL_GRANTS,
      SESSION,
      {},
    );

    expect(page.data).toEqual([{ learner_id: LEARNER_A, status: 'ABSENT' }]);
  });
});
