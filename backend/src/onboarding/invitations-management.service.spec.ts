import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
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
    $queryRaw: jest.fn().mockResolvedValue([]),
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
      // The keyset page SQL: tenant and status bound, newest first, limit + 1.
      const sql = mockPrisma.$queryRaw.mock.calls[0][0];
      expect(sql.text).toContain('ORDER BY t.created_at DESC, t.id DESC');
      expect(sql.values).toEqual(
        expect.arrayContaining(['tenant-1', 'pending', 26]),
      );
      // Hydration by id, with the same omissions as before.
      expect(mockPrisma.user_invitations_v2.findMany).toHaveBeenCalledWith({
        where: { id: { in: [] } },
        omit: { school_id: true, invitation_token: true },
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

  it('FR-012: exposes no legacy soft-cancel (revoke is the only path)', () => {
    expect(
      (service as unknown as Record<string, unknown>).cancelInvitation,
    ).toBeUndefined();
  });
});
