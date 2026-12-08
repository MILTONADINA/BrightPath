import { Test, TestingModule } from '@nestjs/testing';
import { OnboardingInvitationAcceptanceService } from './onboarding-invitation-acceptance.service';
import { PrismaService } from '../prisma/prisma.service';
import { INVITATION_ACCEPT_FAILED } from './onboarding-invitation-acceptance-failure.helper';

/**
 * Regression specs for the invitation acceptance service (onboarding batch a).
 *
 * G  acceptance audit is part of the grant transaction: INV-CONC-002, high.
 * I  an existing same-tenant profile keeps its established fields: INV-TENANCY-022, high.
 * The positive controls pin the allowed paths that the tightening must keep.
 */

// OWNER-INVITE-001: token digests are keyed by ENCRYPTION_KEY.
process.env.ENCRYPTION_KEY = 'onboarding-invitation-test-key';

describe('OnboardingInvitationAcceptanceService (regression)', () => {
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
    $executeRaw: jest.fn().mockResolvedValue(1),
    // AUTH-004: the provider-confirmed address of the accepting subject.
    $queryRaw: jest.fn(() => Promise.resolve([{ email: 'test@test.com' }])),
    $transaction: jest.fn(),
  };
  mockPrisma.$transaction.mockImplementation(
    (cb: (tx: typeof mockPrisma) => Promise<unknown>) => cb(mockPrisma),
  );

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

  describe('G: acceptance audit is part of the grant (INV-CONC-002)', () => {
    it('does not report success when the acceptance audit write fails', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );
      mockPrisma.audit_logs.create.mockRejectedValueOnce(
        new Error('audit log db down'),
      );

      const result = await service.acceptInvitation(user, {
        invitationToken: 'tok',
      });

      // The role grant would have committed, but no invitation_accepted row exists.
      // INV-CONC-002: an effect whose audit record fails to persist MUST NOT be acknowledged as successful.
      expect(result).not.toEqual({ success: true });
      expect(result).toEqual({
        success: false,
        error: INVITATION_ACCEPT_FAILED,
      });
    });

    it('writes the acceptance audit inside the transaction that grants the role', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );
      let insideTransaction = false;
      const auditTransactionStates: boolean[] = [];
      mockPrisma.$transaction.mockImplementationOnce(async (cb) => {
        insideTransaction = true;
        try {
          return await cb(mockPrisma);
        } finally {
          insideTransaction = false;
        }
      });
      mockPrisma.audit_logs.create.mockImplementationOnce(() => {
        auditTransactionStates.push(insideTransaction);
        return Promise.resolve({});
      });

      const result = await service.acceptInvitation(user, {
        invitationToken: 'tok',
      });

      expect(result).toEqual({ success: true });
      expect(auditTransactionStates).toEqual([true]);
    });
  });

  describe('I: existing same-tenant profile (INV-TENANCY-022)', () => {
    it('does not overwrite an existing same-tenant profile name or school with invitation data', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 't1',
        organization_id: 's0',
        full_name: 'Jane Doe',
      });

      await service.acceptInvitation(user, { invitationToken: 'tok' });

      const profileWrites = mockPrisma.profiles.updateMany.mock.calls.map(
        (call: unknown[]) =>
          (call[0] as { data: Record<string, unknown> }).data,
      );
      expect(
        profileWrites.some(
          (data: Record<string, unknown>) =>
            'full_name' in data || 'organization_id' in data,
        ),
      ).toBe(false);
    });

    it('fills empty name and school fields on an existing same-tenant profile', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 't1',
        organization_id: null,
        full_name: null,
        email: 'test@test.com',
      });

      const result = await service.acceptInvitation(user, {
        invitationToken: 'tok',
      });

      expect(result).toEqual({ success: true });
      expect(mockPrisma.profiles.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'u1',
          OR: [{ tenant_id: 't1' }, { tenant_id: null }],
        },
        data: { tenant_id: 't1', organization_id: 's1', full_name: 'Test' },
      });
    });

    it('sets the tenant on an existing profile that has none, without touching other fields', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: null,
        organization_id: 's0',
        full_name: 'Jane Doe',
        email: 'test@test.com',
      });

      const result = await service.acceptInvitation(user, {
        invitationToken: 'tok',
      });

      expect(result).toEqual({ success: true });
      expect(mockPrisma.profiles.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'u1',
          OR: [{ tenant_id: 't1' }, { tenant_id: null }],
        },
        data: { tenant_id: 't1' },
      });
    });
  });
});
