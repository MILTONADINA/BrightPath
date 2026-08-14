import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import { CommunicationApprovalsController } from './communication-approvals.controller';
import { CommunicationApprovalsService } from './communication-approvals.service';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ApprovalDecision } from './dto/comm-approval.dto';

const req = (over: Record<string, unknown> = {}) =>
  ({ user: { tenant_id: 't-1', sub: 'u-1' }, ...over }) as unknown as Request;

describe('CommunicationApprovalsController', () => {
  let controller: CommunicationApprovalsController;
  let service: jest.Mocked<CommunicationApprovalsService>;
  let audit: { log: jest.Mock };

  beforeEach(async () => {
    service = {
      list: jest.fn().mockResolvedValue([]),
      review: jest.fn().mockResolvedValue({ id: 'a-1' }),
    } as unknown as jest.Mocked<CommunicationApprovalsService>;
    audit = { log: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CommunicationApprovalsController],
      providers: [
        { provide: CommunicationApprovalsService, useValue: service },
        { provide: AuditService, useValue: audit },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(CommunicationApprovalsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('list delegates + audits the read', async () => {
    const query = { status: 'pending' } as never;
    await controller.list(req(), query);
    expect(service.list).toHaveBeenCalledWith('t-1', query);
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'READ',
        resourceType: 'MessageApproval',
      }),
    );
  });

  it('review passes tenant + reviewer + dto', async () => {
    await controller.review(
      'a-1',
      { status: ApprovalDecision.APPROVED },
      req(),
    );
    expect(service.review).toHaveBeenCalledWith('t-1', 'a-1', 'u-1', {
      status: ApprovalDecision.APPROVED,
    });
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceId: 'a-1',
        changes: { scope: 'approved' },
      }),
    );
  });

  it('review falls back to empty reviewer when sub absent', async () => {
    await controller.review(
      'a-1',
      { status: ApprovalDecision.REJECTED },
      req({ user: { tenant_id: 't-1' } }),
    );
    expect(service.review).toHaveBeenCalledWith(
      't-1',
      'a-1',
      '',
      expect.anything(),
    );
  });

  it('throws Forbidden without tenant context', () => {
    expect(() => controller.list(req({ user: {} }), {})).toThrow(
      ForbiddenException,
    );
    expect(() =>
      controller.review(
        'a-1',
        { status: ApprovalDecision.APPROVED },
        req({ user: {} }),
      ),
    ).toThrow(ForbiddenException);
  });
});
