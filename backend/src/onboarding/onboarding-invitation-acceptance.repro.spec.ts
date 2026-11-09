import { Test, TestingModule } from '@nestjs/testing';
import { OnboardingInvitationAcceptanceService } from './onboarding-invitation-acceptance.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Convergence repros (onboarding) for the invitation acceptance service.
 * Each test fails on the current code. Shared mock shape mirrors
 * onboarding-invitation-acceptance.service.spec.ts.
 *
 * G  acceptance-audit (cycle 1 :177 / cycle 2 :177): INV-CONC-002, high.
 * H  inviter-ceiling (cycle 1 guard :59, cycle 2 service :97): auth-session, high.
 * I  profile-overwrite (cycle 1 :130): tenant-isolation, high (NEW-CLAUSE).
 * O  legacy school_id (cycle 2 guard :43): INV-TENANCY-002, medium.
 */

// OWNER-INVITE-001: token digests are keyed by ENCRYPTION_KEY.
process.env.ENCRYPTION_KEY = 'onboarding-invitation-test-key';

describe('OnboardingInvitationAcceptanceService (convergence repros)', () => {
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
    mockPrisma.user_roles.findMany.mockResolvedValue([]);
    mockPrisma.staff.create.mockResolvedValue({ id: 'staff-1' });
    mockPrisma.audit_logs.create.mockResolvedValue({});
    mockPrisma.tenants.findUnique.mockResolvedValue({
      timezone: 'Africa/Nairobi',
    });
  });

  afterEach(() => jest.clearAllMocks());

  it('G: does not report success when the acceptance audit write fails', async () => {
    mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(pendingInvitation);
    mockPrisma.audit_logs.create.mockRejectedValueOnce(
      new Error('audit log db down'),
    );

    const result = await service.acceptInvitation(user, {
      invitationToken: 'tok',
    });

    // The role grant committed, but no invitation_accepted row exists. INV-CONC-002:
    // an effect whose audit record fails to persist MUST NOT be acknowledged as successful.
    expect(result).not.toEqual({ success: true });
  });

  it('H: does not grant owner from an invitation whose inviter no longer holds that authority', async () => {
    mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
      ...pendingInvitation,
      role: 'owner',
      organization_id: null,
      school_id: null,
      invited_by: 'owner-1',
    });
    // The inviter was an owner when they invited, and has since been demoted.
    mockPrisma.user_roles.findMany.mockResolvedValue([
      {
        user_id: 'owner-1',
        tenant_id: 't1',
        role: 'principal',
        organization_id: 's1',
      },
    ]);

    await service.acceptInvitation(user, { invitationToken: 'tok' });

    const grantedOwner = mockPrisma.user_roles.create.mock.calls.some(
      (call) =>
        (call[0] as { data: { role: string } }).data.role === 'owner',
    );
    expect(grantedOwner).toBe(false);
  });

  it('I: does not overwrite an existing same-tenant profile name or school with invitation data', async () => {
    mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(pendingInvitation);
    mockPrisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 't1',
      organization_id: 's0',
      full_name: 'Jane Doe',
    });

    await service.acceptInvitation(user, { invitationToken: 'tok' });

    const profileWrites = mockPrisma.profiles.updateMany.mock.calls.map(
      (call) => (call[0] as { data: Record<string, unknown> }).data,
    );
    expect(
      profileWrites.some(
        (data) => 'full_name' in data || 'organization_id' in data,
      ),
    ).toBe(false);
  });

  it('O: a tenant-wide owner grant is not narrowed to a stale legacy school_id', async () => {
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
      .map((call) => (call[0] as { data: { role: string; organization_id: unknown } }).data)
      .filter((data) => data.role === 'owner');
    expect(ownerGrants.length).toBe(1);
    expect(ownerGrants[0].organization_id).toBeNull();
  });
});
