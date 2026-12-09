import { Test, TestingModule } from '@nestjs/testing';
import { OnboardingInvitationAcceptanceService } from './onboarding-invitation-acceptance.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Regression for INV-TENANCY-002 (repro: onboarding-invitation-acceptance.repro.spec.ts,
 * finding O). A tenant-wide owner grant was narrowed to a stale legacy school_id
 * that reissue never cleared. Owner is organization-optional, so the grant must
 * stay tenant-wide. A school-scoped role keeps its legacy school binding.
 */

// OWNER-INVITE-001: token digests are keyed by ENCRYPTION_KEY.
process.env.ENCRYPTION_KEY = 'onboarding-invitation-test-key';

describe('OnboardingInvitationAcceptanceService legacy school_id binding (INV-TENANCY-002)', () => {
  let service: OnboardingInvitationAcceptanceService;

  const mockPrisma = {
    user_invitations_v2: { findFirst: jest.fn(), updateMany: jest.fn() },
    organizations: { findFirst: jest.fn() },
    profiles: {
      findUnique: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
    },
    public_users: { findUnique: jest.fn(), create: jest.fn() },
    staff: { create: jest.fn() },
    user_roles: { create: jest.fn(), findMany: jest.fn() },
    audit_logs: { create: jest.fn() },
    tenants: { findUnique: jest.fn() },
    // AUTH-004: the provider-confirmed address of the accepting subject.
    $queryRaw: jest.fn(() => Promise.resolve([{ email: 'test@test.com' }])),
    $transaction: jest.fn((cb: (tx: unknown) => Promise<unknown>) =>
      cb(mockPrisma),
    ),
  };

  const user = { sub: 'u1', tenant_id: 't1', email: 'test@test.com' };

  const pendingInvitation = {
    id: 'inv-1',
    tenant_id: 't1',
    school_id: null,
    organization_id: 's1',
    username: 'test.user',
    role: 'org_admin',
    status: 'pending',
    display_name: 'Test',
    email: 'test@test.com',
    invited_by: 'admin-1',
    expires_at: new Date(Date.now() + 86400000),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OnboardingInvitationAcceptanceService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get(OnboardingInvitationAcceptanceService);
    mockPrisma.user_invitations_v2.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 's1' });
    mockPrisma.profiles.findUnique.mockResolvedValue(null);
    mockPrisma.profiles.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.profiles.create.mockResolvedValue({});
    mockPrisma.public_users.findUnique.mockResolvedValue(null);
    mockPrisma.public_users.create.mockResolvedValue({});
    mockPrisma.user_roles.create.mockResolvedValue({});
    // INV-AUTHZ-039: the inviter holds tenant-wide owner authority at redemption.
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'owner', organization_id: null },
    ]);
    mockPrisma.staff.create.mockResolvedValue({ id: 'staff-1' });
    mockPrisma.audit_logs.create.mockResolvedValue({});
    mockPrisma.tenants.findUnique.mockResolvedValue({
      timezone: 'Africa/Nairobi',
    });
  });

  afterEach(() => jest.clearAllMocks());

  it('a tenant-wide owner grant is not narrowed to a stale legacy school_id', async () => {
    mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
      ...pendingInvitation,
      role: 'owner',
      organization_id: null,
      school_id: 'school-x',
      invited_by: 'owner-1',
    });
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'school-x' });

    await service.acceptInvitation(user, { invitationToken: 'tok' });

    const ownerGrants = mockPrisma.user_roles.create.mock.calls
      .map(
        (call) =>
          (call[0] as { data: { role: string; organization_id: unknown } })
            .data,
      )
      .filter((data) => data.role === 'owner');
    expect(ownerGrants.length).toBe(1);
    expect(ownerGrants[0].organization_id).toBeNull();
  });

  it('a school-scoped role still binds to its legacy school_id when organization_id is unset', async () => {
    mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
      ...pendingInvitation,
      organization_id: null,
      school_id: 'school-x',
    });
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'school-x' });

    const result = await service.acceptInvitation(user, {
      invitationToken: 'tok',
    });

    expect(result).toEqual({ success: true });
    const grants = mockPrisma.user_roles.create.mock.calls.map(
      (call) => (call[0] as { data: { organization_id: unknown } }).data,
    );
    expect(grants.some((data) => data.organization_id === 'school-x')).toBe(
      true,
    );
  });
});
