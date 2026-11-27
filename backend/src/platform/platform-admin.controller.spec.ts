import { ReviewTransferRequestDto } from './dto/review-transfer-request.dto';
import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PlatformAdminController } from './platform-admin.controller';
import { PlatformService } from './platform.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuditDisclosureGuard } from '../audit/audit-disclosure.guard';

describe('PlatformAdminController', () => {
  let controller: PlatformAdminController;
  let platform: Record<string, jest.Mock>;

  beforeEach(async () => {
    platform = {
      getSupportTickets: jest.fn(),
      updateSupportTicket: jest.fn(),
      getAuditLogs: jest.fn(),
      getSecurityAuditLogs: jest.fn(),
      getScheduledJobs: jest.fn(),
      updateScheduledJob: jest.fn(),
      getTransferRequests: jest.fn(),
      reviewTransferRequest: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PlatformAdminController],
      providers: [{ provide: PlatformService, useValue: platform }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      // Feature 78 FR-013: the disclosure guard is proved in
      // security-audit-fr-013.spec.ts; this spec proves delegation only.
      .overrideGuard(AuditDisclosureGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(PlatformAdminController);
  });

  afterEach(() => jest.clearAllMocks());

  describe('support tickets', () => {
    it('getSupportTickets passes status filter', async () => {
      platform.getSupportTickets.mockResolvedValue([{ id: 't1' }]);
      const query = { status: 'open' } as any;
      const result = await controller.getSupportTickets(query);
      expect(platform.getSupportTickets).toHaveBeenCalledWith(query);
      expect(result).toEqual([{ id: 't1' }]);
    });

    it('getSupportTickets allows undefined status', async () => {
      await controller.getSupportTickets({});
      expect(platform.getSupportTickets).toHaveBeenCalledWith({});
    });

    it('updateSupportTicket forwards id and body', () => {
      platform.updateSupportTicket.mockReturnValue({
        id: '1',
        status: 'closed',
      });
      const req = { user: { sub: 'admin-1' } } as any;
      const result = controller.updateSupportTicket(req, 'uuid-1', {
        status: 'closed',
      } as any);
      expect(platform.updateSupportTicket).toHaveBeenCalledWith(
        'uuid-1',
        { status: 'closed' },
        'admin-1',
      );
      expect(result).toEqual({ id: '1', status: 'closed' });
    });
  });

  describe('audit logs', () => {
    it('getAuditLogs forwards limit', async () => {
      await controller.getAuditLogs({ limit: 50 });
      expect(platform.getAuditLogs).toHaveBeenCalledWith(50);
    });

    it('getAuditLogs uses default limit 100 when not provided', async () => {
      await controller.getAuditLogs({} as never);
      expect(platform.getAuditLogs).toHaveBeenCalledWith(100);
    });

    it('getSecurityAuditLogs forwards cursor and limit', async () => {
      await controller.getSecurityAuditLogs({
        after: 'audit-cursor',
        limit: 25,
      });
      expect(platform.getSecurityAuditLogs).toHaveBeenCalledWith(
        25,
        'audit-cursor',
      );
    });

    it('getSecurityAuditLogs uses pagination defaults when not provided', async () => {
      await controller.getSecurityAuditLogs({});
      expect(platform.getSecurityAuditLogs).toHaveBeenCalledWith(
        100,
        undefined,
      );
    });
  });

  describe('scheduled jobs', () => {
    it('getScheduledJobs delegates', async () => {
      platform.getScheduledJobs.mockResolvedValue(['job-1']);
      const result = await controller.getScheduledJobs();
      expect(result).toEqual(['job-1']);
    });

    it('updateScheduledJob forwards id and body', () => {
      const req = { user: { sub: 'admin-1' } } as any;
      controller.updateScheduledJob(req, 'uuid-1', { enabled: true } as any);
      expect(platform.updateScheduledJob).toHaveBeenCalledWith(
        'uuid-1',
        { enabled: true },
        'admin-1',
      );
    });
  });

  describe('transfer requests', () => {
    it('getTransferRequests delegates', async () => {
      platform.getTransferRequests.mockResolvedValue({ data: [{ id: 'tr1' }] });
      const result = await controller.getTransferRequests({
        limit: 40,
        after: 'cursor-tag',
        status: 'pending',
      } as any);
      expect(result).toEqual({ data: [{ id: 'tr1' }] });
      expect(platform.getTransferRequests).toHaveBeenCalledWith({
        limit: 40,
        after: 'cursor-tag',
        status: 'pending',
      });
    });

    it('reviewTransferRequest passes the target tenant and reviewerId from request', async () => {
      const req = { user: { sub: 'reviewer-1' } } as any;
      const dto = Object.assign(new ReviewTransferRequestDto(), {
        tenant_id: '3f2c1b4a-1111-4222-8333-944455556666',
        action: 'approve' as const,
        reason: 'OK',
      });
      await controller.reviewTransferRequest('uuid-1', dto, req);
      expect(platform.reviewTransferRequest).toHaveBeenCalledWith(
        'uuid-1',
        '3f2c1b4a-1111-4222-8333-944455556666',
        'approve',
        'reviewer-1',
        'OK',
      );
    });

    it('reviewTransferRequest refuses with 401 when user.sub missing', async () => {
      const req = { user: undefined } as any;
      await expect(async () =>
        controller.reviewTransferRequest(
          'uuid-1',
          Object.assign(new ReviewTransferRequestDto(), { action: 'reject' }),
          req,
        ),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(platform.reviewTransferRequest).not.toHaveBeenCalled();
    });

    it('reviewTransferRequest refuses with 401 when user is missing entirely', async () => {
      const req = {} as any;
      await expect(async () =>
        controller.reviewTransferRequest(
          'uuid-1',
          Object.assign(new ReviewTransferRequestDto(), { action: 'approve' }),
          req,
        ),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(platform.reviewTransferRequest).not.toHaveBeenCalled();
    });
  });
});
