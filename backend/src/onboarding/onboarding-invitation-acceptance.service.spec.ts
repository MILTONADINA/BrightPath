import { Test, TestingModule } from '@nestjs/testing';
import { OnboardingInvitationAcceptanceService } from './onboarding-invitation-acceptance.service';
import { PrismaService } from '../prisma/prisma.service';

describe('OnboardingInvitationAcceptanceService', () => {
  let service: OnboardingInvitationAcceptanceService;

  const mockPrisma = {
    user_invitations_v2: { findFirst: jest.fn(), update: jest.fn() },
    profiles: { upsert: jest.fn() },
    user_roles: { create: jest.fn() },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn((cb: (tx: unknown) => Promise<unknown>) =>
      cb(mockPrisma),
    ),
  };

  const user = { sub: 'u1', tenant_id: 't1', email: 'test@test.com' };

  const pendingInvitation = {
    id: 'inv-1',
    tenant_id: 't1',
    school_id: 's1',
    role: 'teacher',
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
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getInvitationByToken', () => {
    it('returns the invitation when found', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );
      expect(await service.getInvitationByToken('tok')).toEqual(
        pendingInvitation,
      );
    });

    it('returns not-found error when missing', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(null);
      expect(await service.getInvitationByToken('bad')).toEqual({
        error: 'Invitation not found or expired',
      });
    });

    it('returns fetch error on DB failure', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockRejectedValue(
        new Error('DB'),
      );
      expect(await service.getInvitationByToken('tok')).toEqual({
        error: 'Failed to fetch invitation',
      });
    });
  });

  describe('acceptInvitation', () => {
    it('accepts a valid invitation', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );
      const result = await service.acceptInvitation(user, {
        invitationToken: 'tok',
      });
      expect(result).toEqual({ success: true });
      expect(mockPrisma.profiles.upsert).toHaveBeenCalled();
      expect(mockPrisma.user_roles.create).toHaveBeenCalled();
    });

    it('fails when invitation not found', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(null);
      expect(
        await service.acceptInvitation(user, { invitationToken: 'bad' }),
      ).toEqual({
        success: false,
        error: 'Invitation not found or already accepted',
      });
    });

    it('fails when invitation expired', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        ...pendingInvitation,
        expires_at: new Date(Date.now() - 86400000),
      });
      expect(
        await service.acceptInvitation(user, { invitationToken: 'tok' }),
      ).toEqual({ success: false, error: 'Invitation has expired' });
    });

    it('rejects when authenticated email differs from invitation email', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        ...pendingInvitation,
        email: 'invited@test.com',
      });
      const result = await service.acceptInvitation(
        { ...user, email: 'different@test.com' },
        { invitationToken: 'tok' },
      );
      expect(result).toEqual({
        success: false,
        error: 'This invitation was sent to a different email address',
      });
    });

    // R18-12: the email-match guard must fail CLOSED when the JWT carries no
    // email claim and the invitation is email-bound. Previously the
    // `userEmail &&` conjunction short-circuited and the binding was skipped.
    it('rejects an email-bound invitation when the caller JWT has no email claim', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        ...pendingInvitation,
        email: 'invited@test.com',
      });
      const result = await service.acceptInvitation(
        { sub: 'u1', tenant_id: 't1' }, // no email claim
        { invitationToken: 'tok' },
      );
      expect(result).toEqual({
        success: false,
        error: 'This invitation was sent to a different email address',
      });
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('rejects an email-bound invitation when the caller email is empty string', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        ...pendingInvitation,
        email: 'invited@test.com',
      });
      const result = await service.acceptInvitation(
        { sub: 'u1', tenant_id: 't1', email: '' },
        { invitationToken: 'tok' },
      );
      expect(result.success).toBe(false);
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('allows acceptance when the invitation carries no bound email', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        ...pendingInvitation,
        email: null,
      });
      const result = await service.acceptInvitation(
        { sub: 'u1', tenant_id: 't1' }, // no email claim either
        { invitationToken: 'tok' },
      );
      expect(result).toEqual({ success: true });
      expect(mockPrisma.user_roles.create).toHaveBeenCalled();
    });

    it('handles transaction error gracefully', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );
      mockPrisma.$transaction.mockRejectedValueOnce(new Error('TX failed'));
      const result = await service.acceptInvitation(user, {
        invitationToken: 'tok',
      });
      expect(result.success).toBe(false);
      expect(result.error).toContain('TX failed');
    });

    it('swallows audit-log creation errors (non-blocking)', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );
      mockPrisma.audit_logs.create.mockRejectedValueOnce(
        new Error('audit log db down'),
      );
      const result = await service.acceptInvitation(user, {
        invitationToken: 'tok',
      });
      expect(result).toEqual({ success: true });
      await new Promise((resolve) => setImmediate(resolve));
    });
  });
});
