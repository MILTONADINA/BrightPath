import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { InvitationsManagementService } from './invitations-management.service';
import { PrismaService } from '../prisma/prisma.service';
import { TransactionalMailService } from '../transactional-mail/transactional-mail.service';

describe('InvitationsManagementService', () => {
  let service: InvitationsManagementService;

  const mockPrisma = {
    user_invitations_v2: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
    user_roles: { findMany: jest.fn() },
    organizations: { findFirst: jest.fn() },
  };
  const mockMail = { sendInvitation: jest.fn() };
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
        { provide: TransactionalMailService, useValue: mockMail },
      ],
    }).compile();
    service = module.get(InvitationsManagementService);
    mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'owner' }]);
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    mockPrisma.user_invitations_v2.updateMany.mockResolvedValue({ count: 1 });
    mockMail.sendInvitation.mockResolvedValue('SENT');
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
      await service.list('tenant-1', 'pending');
      expect(mockPrisma.user_invitations_v2.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1', status: 'pending' },
        omit: { school_id: true, invitation_token: true },
        orderBy: { created_at: 'desc' },
        take: 100,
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

    it('extends the exact pending row and reuses its still-valid token', async () => {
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
        updated_at: pendingInvitation.updated_at,
      });
      expect(updateArg.data).not.toHaveProperty('invitation_token');
      expect(updateArg.data).not.toHaveProperty('status');
      expect(updateArg.data).not.toHaveProperty('accepted_at');
      // The preserved, already-delivered token goes to the one mail operation,
      // which composes the link from the configured portal origin only.
      expect(mockMail.sendInvitation).toHaveBeenCalledWith({
        to: 'a@b.com',
        token: 'old-token',
        expiresAt: expect.any(Date),
        role: 'org_admin',
        recipientName: 'A B',
      });
      expect(result).toEqual(
        expect.objectContaining({
          success: true,
          notification_sent: true,
          notification_error: null,
        }),
      );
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
        expect(mockMail.sendInvitation).not.toHaveBeenCalled();
      },
    );

    it('loses safely when acceptance or another lifecycle write wins the CAS', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );
      mockPrisma.user_invitations_v2.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        service.resend('inv-1', 'tenant-1', 'admin-1'),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(mockMail.sendInvitation).not.toHaveBeenCalled();
    });

    it.each([
      ['FAILED', 'EMAIL_DELIVERY_FAILED'],
      ['DISABLED', 'EMAIL_NOT_CONFIGURED'],
    ] as const)(
      'reports an undelivered link (%s) without changing the invitation token',
      async (delivery, error) => {
        mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
          pendingInvitation,
        );
        mockMail.sendInvitation.mockResolvedValue(delivery);

        const result = await service.resend('inv-1', 'tenant-1', 'admin-1');

        const updateData =
          mockPrisma.user_invitations_v2.updateMany.mock.calls[0][0].data;
        expect(updateData).not.toHaveProperty('invitation_token');
        expect(result).toEqual(
          expect.objectContaining({
            success: false,
            error,
            notification_sent: false,
            notification_error: error,
          }),
        );
      },
    );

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
      expect(mockMail.sendInvitation).not.toHaveBeenCalled();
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
      expect(mockMail.sendInvitation).not.toHaveBeenCalled();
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

    it('hands the client-controlled display name over as data, never as markup', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        ...pendingInvitation,
        display_name: '<img src=x onerror=alert(1)>',
      });

      await service.resend('inv-1', 'tenant-1', 'admin-1');

      // Composition and escaping belong to the mail operation (its templates
      // spec proves the escaping); this service never builds HTML.
      expect(mockMail.sendInvitation).toHaveBeenCalledWith(
        expect.objectContaining({
          recipientName: '<img src=x onerror=alert(1)>',
        }),
      );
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
          updated_at: pendingInvitation.updated_at,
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
