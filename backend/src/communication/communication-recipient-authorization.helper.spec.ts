import { authorizedCommunicationRecipientKeys } from './communication-recipient-authorization.helper';

/**
 * INV-TENANCY-012 coverage: a guardian link whose account link is missing
 * (user_id null) cannot be delivered. The fan-out must drop it before the
 * narrowing helper runs — never coerce it to '' through the live-path check.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';

function prismaWith(links: unknown[], guardians: unknown[] = []) {
  return {
    profiles: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    students: { findMany: jest.fn().mockResolvedValue([]) },
    staff: { findMany: jest.fn().mockResolvedValue([]) },
    guardians: {
      findMany: jest.fn().mockResolvedValue(guardians),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    student_guardians: { findMany: jest.fn().mockResolvedValue(links) },
    learner_relationships: { findMany: jest.fn().mockResolvedValue([]) },
    organizations: { findMany: jest.fn().mockResolvedValue([]) },
  } as never;
}

const scope = { tenantWide: false, organizationIds: [SCHOOL] };

describe('guardian recipient links without a linked account', () => {
  const originalEnv = process.env.BP_FLAG_IDENTITY_RELATIONSHIPS;
  beforeAll(() => {
    process.env.BP_FLAG_IDENTITY_RELATIONSHIPS = 'on';
  });
  afterAll(() => {
    if (originalEnv === undefined)
      delete process.env.BP_FLAG_IDENTITY_RELATIONSHIPS;
    else process.env.BP_FLAG_IDENTITY_RELATIONSHIPS = originalEnv;
  });
  it('drop a null user_id link before narrowing; a real link survives', async () => {
    const prisma = prismaWith(
      [
        { student_id: 'stu-1', guardians: { user_id: 'g-1' } },
        { student_id: 'stu-2', guardians: { user_id: null } },
      ],
      [{ user_id: 'g-1' }],
    );
    const authorized = await authorizedCommunicationRecipientKeys(
      prisma,
      TENANT,
      [
        { recipient_type: 'PARENT' as never, recipient_id: 'g-1' },
        { recipient_type: 'PARENT' as never, recipient_id: 'g-none' },
      ],
      scope,
    );
    expect(prisma.student_guardians.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          guardians: expect.objectContaining({ user_id: { in: ['g-1'] } }),
        }),
      }),
    );
    // The null-user_id link was read, but it authorizes nothing: there is no
    // PARENT key for it, and the recipient without a linked account (g-none)
    // is not admitted either.
    expect(authorized.has('PARENT:g-none')).toBe(false);
    expect(
      [...authorized]
        .filter((k) => k.startsWith('PARENT:'))
        .filter((k) => k !== 'PARENT:g-1'),
    ).toHaveLength(0);
  });
});
