import { Test, TestingModule } from '@nestjs/testing';
import { OnboardingInvitationAcceptanceService } from './onboarding-invitation-acceptance.service';
import { INVITER_NO_LONGER_AUTHORIZED } from './onboarding-invitation-inviter-ceiling.helper';
import { PrismaService } from '../prisma/prisma.service';
import { INVITATION_INVALID_MESSAGE } from './invitation-generic-failure.helper';

/**
 * INV-AUTHZ-039 regression: an owner invitation is redeemed only if its inviter
 * still holds owner authority in the tenant. Repro origin: onboarding-7
 * (onboarding-invitation-acceptance.guard.ts:59), high/auth-session.
 */

// OWNER-INVITE-001: token digests are keyed by ENCRYPTION_KEY.
process.env.ENCRYPTION_KEY = 'onboarding-invitation-test-key';

describe('OnboardingInvitationAcceptanceService inviter ceiling (INV-AUTHZ-039)', () => {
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

  const ownerInvitation = {
    id: 'inv-owner',
    tenant_id: 't1',
    school_id: null,
    organization_id: null,
    username: 'test.owner',
    role: 'owner',
    status: 'pending',
    display_name: 'Test',
    email: 'test@test.com',
    invited_by: 'owner-1',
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

  it('H: does not grant owner from an invitation whose inviter no longer holds that authority', async () => {
    mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(ownerInvitation);
    // The inviter was an owner when they invited, and has since been demoted.
    mockPrisma.user_roles.findMany.mockResolvedValue([
      {
        user_id: 'owner-1',
        tenant_id: 't1',
        role: 'principal',
        organization_id: 's1',
      },
    ]);

    const result = await service.acceptInvitation(user, {
      invitationToken: 'tok',
    });

    const grantedOwner = mockPrisma.user_roles.create.mock.calls.some(
      (call) => (call[0] as { data: { role: string } }).data.role === 'owner',
    );
    expect(grantedOwner).toBe(false);
    // Feature 96 FR-009 / SC-004: the refusal answers the one generic body;
    // the inviter-ceiling cause is logged as a class, never returned.
    expect(result).toEqual({
      success: false,
      error: INVITATION_INVALID_MESSAGE,
    });
    expect(JSON.stringify(result)).not.toContain(INVITER_NO_LONGER_AUTHORIZED);
  });

  it('still grants owner when the inviter currently holds tenant-wide owner authority', async () => {
    mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(ownerInvitation);
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'owner', organization_id: null },
    ]);

    const result = await service.acceptInvitation(user, {
      invitationToken: 'tok',
    });

    expect(result).toEqual({ success: true });
    const ownerGrants = mockPrisma.user_roles.create.mock.calls
      .map((call) => (call[0] as { data: { role: string } }).data)
      .filter((data) => data.role === 'owner');
    expect(ownerGrants).toHaveLength(1);
  });
});
