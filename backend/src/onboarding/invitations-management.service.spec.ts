import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InvitationsManagementService } from './invitations-management.service';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';

describe('InvitationsManagementService', () => {
  let service: InvitationsManagementService;

  const mockPrisma = {
    user_invitations_v2: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    profiles: {
      upsert: jest.fn(),
      findUnique: jest.fn(),
    },
    organizations: {
      findFirst: jest.fn(),
    },
  };
  const mockEmail = { sendEmail: jest.fn() };
  const mockConfig = { get: jest.fn() };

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
        // SEC R65: the acceptance credential must never be surfaced in the list.
        omit: { invitation_token: true },
        orderBy: { created_at: 'desc' },
        take: 100,
      });
    });
  });

  describe('resend', () => {
    it('404s when the invitation is not in the caller tenant', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(null);
      await expect(service.resend('inv-1', 'tenant-1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('rotates the token, extends expiry and re-emails', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        id: 'inv-1',
        email: 'a@b.com',
        display_name: 'A B',
        role: 'teacher',
        tenant_id: 'tenant-1',
      });
      mockPrisma.user_invitations_v2.update.mockImplementation(
        ({ data }: { data: Record<string, unknown> }) => ({
          id: 'inv-1',
          email: 'a@b.com',
          display_name: 'A B',
          role: 'teacher',
          ...data,
        }),
      );
      mockEmail.sendEmail.mockResolvedValue({ success: true });
      mockConfig.get.mockReturnValue(undefined);

      const result = await service.resend('inv-1', 'tenant-1');

      const updateArg = mockPrisma.user_invitations_v2.update.mock.calls[0][0];
      expect(updateArg.where).toEqual({ id: 'inv-1' });
      expect(updateArg.data.status).toBe('pending');
      expect(typeof updateArg.data.invitation_token).toBe('string');
      expect(mockEmail.sendEmail).toHaveBeenCalled();
      expect(result.success).toBe(true);
    });

    // Injection: display_name and role are client-controlled — they must be
    // HTML-escaped before interpolation into the email body so an attacker
    // cannot inject markup/script (stored/reflected HTML injection).
    it('escapes client-controlled display_name and role in the email HTML', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        id: 'inv-1',
        email: 'a@b.com',
        display_name: '<img src=x onerror=alert(1)>',
        role: '<b>admin</b>',
        tenant_id: 'tenant-1',
      });
      mockPrisma.user_invitations_v2.update.mockImplementation(
        ({ data }: { data: Record<string, unknown> }) => ({
          id: 'inv-1',
          email: 'a@b.com',
          display_name: '<img src=x onerror=alert(1)>',
          role: '<b>admin</b>',
          ...data,
        }),
      );
      mockEmail.sendEmail.mockResolvedValue({ success: true });
      mockConfig.get.mockReturnValue(undefined);

      await service.resend('inv-1', 'tenant-1');

      const html = mockEmail.sendEmail.mock.calls[0][0].html as string;
      expect(html).not.toContain('<img src=x onerror=alert(1)>');
      expect(html).not.toContain('<b>admin</b>');
      expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
      expect(html).toContain('&lt;b&gt;admin&lt;/b&gt;');
    });
  });

  describe('cancelInvitation', () => {
    it('rejects when caller has no tenant', async () => {
      await expect(
        service.cancelInvitation('inv-1', undefined),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('404s when the invitation is not in the caller tenant', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(null);
      await expect(
        service.cancelInvitation('inv-1', 'tenant-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('soft-cancels the invitation in the caller tenant', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        id: 'inv-1',
        tenant_id: 'tenant-1',
      });
      mockPrisma.user_invitations_v2.update.mockResolvedValue({ id: 'inv-1' });

      const result = await service.cancelInvitation('inv-1', 'tenant-1');

      expect(mockPrisma.user_invitations_v2.findFirst).toHaveBeenCalledWith({
        where: { id: 'inv-1', tenant_id: 'tenant-1' },
      });
      const updateArg = mockPrisma.user_invitations_v2.update.mock.calls[0][0];
      expect(updateArg.where).toEqual({ id: 'inv-1' });
      expect(updateArg.data.status).toBe('cancelled');
      expect(result).toEqual({ success: true, invitation_id: 'inv-1' });
    });
  });

  describe('createInvitationProfile', () => {
    it('rejects without a tenant', async () => {
      await expect(
        service.createInvitationProfile(undefined, 'u1', {
          id: 'u1',
          full_name: 'A',
          email: 'a@b.com',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('rejects when data.id is not the caller JWT subject (cross-user tamper)', async () => {
      await expect(
        service.createInvitationProfile('tenant-1', 'attacker-id', {
          id: 'victim-id',
          full_name: 'Mallory',
          email: 'm@evil.com',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
      expect(mockPrisma.profiles.upsert).not.toHaveBeenCalled();
    });

    it('rejects when the caller JWT subject is missing', async () => {
      await expect(
        service.createInvitationProfile('tenant-1', undefined, {
          id: 'u1',
          full_name: 'A',
          email: 'a@b.com',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.profiles.upsert).not.toHaveBeenCalled();
    });

    it('forces the JWT tenant onto the upserted profile', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);
      mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
      mockPrisma.profiles.upsert.mockResolvedValue({ id: 'u1' });
      await service.createInvitationProfile('tenant-1', 'u1', {
        id: 'u1',
        school_id: 'org-1',
        full_name: 'A',
        email: 'a@b.com',
        phone: '+254700000000',
      });
      const arg = mockPrisma.profiles.upsert.mock.calls[0][0];
      expect(arg.where).toEqual({ id: 'u1' });
      expect(arg.create.tenant_id).toBe('tenant-1');
      expect(arg.create.organization_id).toBe('org-1');
    });

    it('updates an existing same-tenant profile (own-tenant id)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrisma.profiles.upsert.mockResolvedValue({ id: 'u1' });
      await service.createInvitationProfile('tenant-1', 'u1', {
        id: 'u1',
        full_name: 'A',
        email: 'a@b.com',
      });
      expect(mockPrisma.profiles.upsert).toHaveBeenCalled();
    });

    it('rejects when the target id belongs to another tenant (cross-tenant takeover)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-2',
      });
      await expect(
        service.createInvitationProfile('tenant-1', 'victim-id', {
          id: 'victim-id',
          full_name: 'Mallory',
          email: 'm@evil.com',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.profiles.upsert).not.toHaveBeenCalled();
    });

    it('404s when school_id (org FK) is not in the caller tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);
      mockPrisma.organizations.findFirst.mockResolvedValue(null);
      await expect(
        service.createInvitationProfile('tenant-1', 'u1', {
          id: 'u1',
          school_id: 'foreign-org',
          full_name: 'A',
          email: 'a@b.com',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrisma.profiles.upsert).not.toHaveBeenCalled();
    });
  });
});
