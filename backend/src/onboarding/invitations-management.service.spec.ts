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

// OWNER-INVITE-001: token digests are keyed by ENCRYPTION_KEY; tests need a key.
process.env.ENCRYPTION_KEY = 'onboarding-invitation-test-key';

describe('InvitationsManagementService', () => {
  let service: InvitationsManagementService;

  const mockPrisma = {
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

  it('FR-009: exposes no same-row resend (re-send is revoke plus re-issue)', () => {
    expect(
      (service as unknown as Record<string, unknown>).resend,
    ).toBeUndefined();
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
