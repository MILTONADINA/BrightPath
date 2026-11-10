// Row BP-ATTENDANCE-PROJECTION-001 / FR-018 (BP-BLUEPRINT-0049-001).
// An attendance-purpose learner payload carries only learner_id and mark status.
// Clinical, conduct, finance and accommodation columns are never selected, and
// a stored row that happens to carry them is not echoed back to an attendance user.
import { listSessionRoster } from './attendance-configured-session-read.helper';
import { PrismaService } from '../prisma/prisma.service';
import { resolveAttendanceScope } from './attendance-organization-scope.helper';
import { assertAttendanceClassReadable } from './attendance-read-scope.helper';

jest.mock('./attendance-organization-scope.helper', () => ({
  ...jest.requireActual('./attendance-organization-scope.helper'),
  resolveAttendanceScope: jest.fn(),
}));
jest.mock('./attendance-read-scope.helper', () => ({
  ...jest.requireActual('./attendance-read-scope.helper'),
  assertAttendanceClassReadable: jest.fn(),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const TENANT_WIDE = { tenantWide: true, organizationIds: [] as string[] };
const ORG = '22222222-2222-4222-8222-222222222222';
const COHORT = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const SESSION = '77777777-7777-4777-8777-777777777777';
const LEARNER = '88888888-8888-4888-8888-888888888888';

const FORBIDDEN_PURPOSE_FIELDS = [
  'clinical_notes',
  'medical_conditions',
  'conduct_incidents',
  'discipline_notes',
  'fee_balance',
  'invoices',
  'accommodation',
  'special_needs',
  'date_of_birth',
  'national_id',
];

function makePrisma(markRows: Array<Record<string, unknown>>) {
  const findMany = jest.fn().mockResolvedValue(markRows);
  const prisma = {
    attendance_sessions: {
      findFirst: jest.fn().mockResolvedValue({
        id: SESSION,
        organization_id: ORG,
        cohort_id: COHORT,
        tenant_id: TENANT,
      }),
    },
    attendance_session_marks: { findMany },
    attendance_corrections: { findMany: jest.fn().mockResolvedValue([]) },
  };
  return { prisma: prisma as unknown as PrismaService, findMany, raw: prisma };
}

describe('BP-ATTENDANCE-PROJECTION-001 FR-018 attendance-purpose projection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (resolveAttendanceScope as jest.Mock).mockResolvedValue({
      tenantId: TENANT,
      organizationId: ORG,
    });
    (assertAttendanceClassReadable as jest.Mock).mockResolvedValue(undefined);
  });

  it('selects only learner_id and status from the mark table', async () => {
    const { prisma, findMany } = makePrisma([]);
    await listSessionRoster(
      prisma,
      ACTOR,
      TENANT,
      { roles: ['TEACHER'], roleScope: TENANT_WIDE },
      SESSION,
      {},
    );
    const args = findMany.mock.calls[0][0];
    expect(Object.keys(args.select).sort()).toEqual(['learner_id', 'status']);
    for (const field of FORBIDDEN_PURPOSE_FIELDS) {
      expect(args.select).not.toHaveProperty(field);
    }
  });

  it('scopes the mark read to tenant and school of the session', async () => {
    const { prisma, findMany } = makePrisma([]);
    await listSessionRoster(
      prisma,
      ACTOR,
      TENANT,
      { roles: ['TEACHER'], roleScope: TENANT_WIDE },
      SESSION,
      {},
    );
    expect(findMany.mock.calls[0][0].where).toEqual(
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: ORG,
        session_id: SESSION,
      }),
    );
  });

  it('returns no clinical, conduct, finance or accommodation key even when the stored row carries one', async () => {
    const leaked = {
      learner_id: LEARNER,
      status: 'PRESENT',
      ...Object.fromEntries(FORBIDDEN_PURPOSE_FIELDS.map((f) => [f, 'x'])),
    };
    const { prisma } = makePrisma([leaked]);
    const page = await listSessionRoster(
      prisma,
      ACTOR,
      TENANT,
      { roles: ['TEACHER'], roleScope: TENANT_WIDE },
      SESSION,
      {},
    );
    expect(page.data).toEqual([{ learner_id: LEARNER, status: 'PRESENT' }]);
    for (const field of FORBIDDEN_PURPOSE_FIELDS) {
      expect(page.data[0]).not.toHaveProperty(field);
    }
  });
});
