import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InvitationsManagementService } from './invitations-management.service';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { hashInvitationToken } from './invitation-token.helper';

// OWNER-INVITE-001: token digests are keyed by ENCRYPTION_KEY; tests need a key.
process.env.ENCRYPTION_KEY = 'onboarding-invitation-test-key';

describe('InvitationsManagementService', () => {
  let service: InvitationsManagementService;

  const mockPrisma: any = {
    // US-52.1 / FR-002: the list reads rows and count in one snapshot.
    $queryRaw: jest.fn().mockResolvedValue([{ now: new Date(0) }]),
    $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(mockPrisma)),
    user_invitations_v2: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
    user_roles: { findMany: jest.fn() },
    organizations: { findFirst: jest.fn() },
  };
  const mockEmail = { sendEmail: jest.fn() };
  const mockConfig = { get: jest.fn() };
  const pendingInvitation = {
    id: 'inv-1',
    email: 'a@b.com',
    display_name: 'A B',
    role: 'org_admin',
    tenant_id: 'tenant-1',
    school_id: 'org-1',
    organization_id: 'org-1',
    status: 'pending',
    invitation_token: 'old-token',
    updated_at: new Date('2026-07-31T00:00:00.000Z'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvitationsManagementService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: EmailService, useValue: mockEmail },
        { provide: ConfigService, useValue: mockConfig },
      ],
    }).compile();
    service = module.get(InvitationsManagementService);
    mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'owner' }]);
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    mockPrisma.user_invitations_v2.updateMany.mockResolvedValue({ count: 1 });
    mockEmail.sendEmail.mockResolvedValue({ success: true });
    mockConfig.get.mockReturnValue(undefined);
  });

  afterEach(() => jest.clearAllMocks());

  describe('list', () => {
    it('rejects when caller has no tenant', async () => {
      await expect(service.list(undefined)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('scopes the query to the caller tenant and status filter', async () => {
      mockPrisma.user_invitations_v2.findMany.mockResolvedValue([]);
      mockPrisma.user_invitations_v2.count.mockResolvedValue(0);
      await service.list('tenant-1', 'pending', 'admin-1');
      expect(mockPrisma.user_invitations_v2.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1', status: 'pending' },
        omit: { school_id: true, invitation_token: true },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: 26,
      });
      expect(mockPrisma.user_invitations_v2.count).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1', status: 'pending' },
      });
    });
  });

  describe('resend', () => {
    it('404s when the invitation is not in the caller tenant', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(null);
      await expect(
        service.resend('inv-1', 'tenant-1', 'admin-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('re-issues the exact pending row: stores only the new digest and a fresh 72-hour expiry', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-08-21T12:00:00Z'));
      try {
        mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
          pendingInvitation,
        );

        const result = await service.resend('inv-1', 'tenant-1', 'admin-1');

        expect(mockPrisma.user_invitations_v2.findFirst).toHaveBeenCalledWith({
          where: { id: 'inv-1', tenant_id: 'tenant-1' },
          omit: { school_id: true },
        });

        const updateArg =
          mockPrisma.user_invitations_v2.updateMany.mock.calls[0][0];
        expect(updateArg.where).toEqual({
          id: 'inv-1',
          tenant_id: 'tenant-1',
          status: 'pending',
          invitation_token: 'old-token',
        });
        const emailed =
          mockEmail.sendEmail.mock.calls[0][0].html.match(
            /token=([0-9a-f]{64})/,
          );
        expect(emailed).not.toBeNull();
        expect(updateArg.data.invitation_token).toBe(
          hashInvitationToken(emailed[1]),
        );
        expect(updateArg.data.invitation_token).not.toBe(emailed[1]);
        expect(updateArg.data.expires_at).toEqual(
          new Date('2026-08-24T12:00:00Z'),
        );
        expect(result.expires_at).toEqual(new Date('2026-08-24T12:00:00Z'));
        expect(updateArg.data).not.toHaveProperty('status');
        expect(updateArg.data).not.toHaveProperty('accepted_at');
        expect(mockEmail.sendEmail.mock.calls[0][0].html).toContain(
          'expires in 72 hours',
        );
        expect(mockEmail.sendEmail.mock.calls[0][0].html).not.toContain(
          'old-token',
        );
        expect(result).toEqual(
          expect.objectContaining({
            success: true,
            notification_sent: true,
            notification_error: null,
          }),
        );
      } finally {
        jest.useRealTimers();
      }
    });

    it.each(['accepted', 'cancelled'])(
      'does not resurrect a terminal %s invitation',
      async (status) => {
        mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
          ...pendingInvitation,
          status,
        });
        await expect(
          service.resend('inv-1', 'tenant-1', 'admin-1'),
        ).rejects.toBeInstanceOf(ConflictException);
        expect(
          mockPrisma.user_invitations_v2.updateMany,
        ).not.toHaveBeenCalled();
        expect(mockEmail.sendEmail).not.toHaveBeenCalled();
      },
    );

    it('re-issues an expired pending invitation with a fresh 72-hour token, as the edge path does', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-08-21T12:00:00Z'));
      try {
        mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
          ...pendingInvitation,
          expires_at: new Date('2026-08-20T12:00:00Z'),
        });

        const result = await service.resend('inv-1', 'tenant-1', 'admin-1');

        const updateArg =
          mockPrisma.user_invitations_v2.updateMany.mock.calls[0][0];
        expect(updateArg.where.status).toBe('pending');
        expect(updateArg.data.expires_at).toEqual(
          new Date('2026-08-24T12:00:00Z'),
        );
        expect(updateArg.data.invitation_token).not.toBe('old-token');
        expect(result.success).toBe(true);
      } finally {
        jest.useRealTimers();
      }
    });

    it('loses safely when acceptance or another lifecycle write wins the CAS', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );
      mockPrisma.user_invitations_v2.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        service.resend('inv-1', 'tenant-1', 'admin-1'),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(mockEmail.sendEmail).not.toHaveBeenCalled();
    });

    it('reports provider failure and leaves the re-issued digest pending (the old link is revoked)', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );
      mockEmail.sendEmail.mockResolvedValue({
        success: false,
        error: 'Provider unavailable',
      });

      const result = await service.resend('inv-1', 'tenant-1', 'admin-1');

      const updateData =
        mockPrisma.user_invitations_v2.updateMany.mock.calls[0][0].data;
      expect(updateData.invitation_token).toMatch(/^[0-9a-f]{64}$/);
      expect(updateData.invitation_token).not.toBe(
        hashInvitationToken('old-token'),
      );
      expect(result).toEqual(
        expect.objectContaining({
          success: false,
          error: 'Provider unavailable',
          notification_sent: false,
          notification_error: 'Provider unavailable',
        }),
      );
    });

    it('fails closed when the current actor can no longer grant the role', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        ...pendingInvitation,
        role: 'owner',
      });
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);

      await expect(
        service.resend('inv-1', 'tenant-1', 'admin-1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.user_invitations_v2.updateMany).not.toHaveBeenCalled();
      expect(mockEmail.sendEmail).not.toHaveBeenCalled();
    });

    it('rejects an invalid or foreign stored organization binding', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );
      mockPrisma.organizations.findFirst.mockResolvedValue(null);

      await expect(
        service.resend('inv-1', 'tenant-1', 'admin-1'),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(mockPrisma.organizations.findFirst).toHaveBeenCalledWith({
        where: { id: 'org-1', tenant_id: 'tenant-1' },
        select: { id: true },
      });
      expect(mockEmail.sendEmail).not.toHaveBeenCalled();
    });

    it('rejects a missing actor and a legacy invitation without email', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );
      await expect(service.resend('inv-1', 'tenant-1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );

      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        ...pendingInvitation,
        email: null,
      });
      await expect(
        service.resend('inv-1', 'tenant-1', 'admin-1'),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('escapes the client-controlled display name in email HTML', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        ...pendingInvitation,
        display_name: '<img src=x onerror=alert(1)>',
      });

      await service.resend('inv-1', 'tenant-1', 'admin-1');
      const html = mockEmail.sendEmail.mock.calls[0][0].html as string;
      expect(html).not.toContain('<img src=x onerror=alert(1)>');
      expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    });
  });

  describe('cancelInvitation', () => {
    it('prevents a lower-privileged actor from cancelling an owner invitation', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        ...pendingInvitation,
        role: 'owner',
      });
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);

      await expect(
        service.cancelInvitation('inv-1', 'tenant-1', 'admin-1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.user_roles.findMany).toHaveBeenCalledWith({
        where: { user_id: 'admin-1', tenant_id: 'tenant-1' },
        select: { role: true, organization_id: true },
        distinct: ['role', 'organization_id'],
      });
      expect(mockPrisma.user_invitations_v2.updateMany).not.toHaveBeenCalled();
    });

    it('rejects when caller has no tenant', async () => {
      await expect(
        service.cancelInvitation('inv-1', undefined),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('fails closed when the authenticated actor is missing', async () => {
      await expect(
        service.cancelInvitation('inv-1', 'tenant-1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.user_invitations_v2.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.user_invitations_v2.updateMany).not.toHaveBeenCalled();
    });

    it('404s when the invitation is not in the caller tenant', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(null);
      await expect(
        service.cancelInvitation('inv-1', 'tenant-1', 'owner-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('soft-cancels only the exact still-pending invitation', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );
      const result = await service.cancelInvitation(
        'inv-1',
        'tenant-1',
        'owner-1',
      );
      expect(mockPrisma.user_invitations_v2.findFirst).toHaveBeenCalledWith({
        where: { id: 'inv-1', tenant_id: 'tenant-1' },
        omit: { school_id: true },
      });
      expect(mockPrisma.user_invitations_v2.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'inv-1',
          tenant_id: 'tenant-1',
          status: 'pending',
          invitation_token: 'old-token',
        },
        data: { status: 'cancelled', updated_at: expect.any(Date) },
      });
      expect(mockPrisma.user_roles.findMany).toHaveBeenCalledWith({
        where: { user_id: 'owner-1', tenant_id: 'tenant-1' },
        select: { role: true, organization_id: true },
        distinct: ['role', 'organization_id'],
      });
      expect(result).toEqual({ success: true, invitation_id: 'inv-1' });
    });

    it('does not overwrite an accepted invitation and loses a concurrent race safely', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        ...pendingInvitation,
        status: 'accepted',
      });
      await expect(
        service.cancelInvitation('inv-1', 'tenant-1', 'owner-1'),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(mockPrisma.user_invitations_v2.updateMany).not.toHaveBeenCalled();

      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );
      mockPrisma.user_invitations_v2.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        service.cancelInvitation('inv-1', 'tenant-1', 'owner-1'),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });
});
