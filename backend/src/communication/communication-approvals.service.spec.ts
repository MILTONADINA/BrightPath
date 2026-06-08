import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { CommunicationApprovalsService } from './communication-approvals.service';
import { PrismaService } from '../prisma/prisma.service';
import { ApprovalDecision } from './dto/comm-approval.dto';

const TENANT = 't-1';
const approval = (over: Record<string, unknown> = {}) => ({
  id: 'a-1',
  tenant_id: TENANT,
  message_id: 'tpl-1',
  requested_by: 'user-1',
  reviewer_role: null,
  reviewer_id: null,
  status: 'pending',
  rejection_reason: null,
  expires_at: null,
  reviewed_at: null,
  reviewed_by: null,
  created_at: new Date('2026-06-05T10:00:00.000Z'),
  updated_at: new Date('2026-06-05T10:00:00.000Z'),
  ...over,
});

describe('CommunicationApprovalsService', () => {
  let service: CommunicationApprovalsService;
  let prisma: {
    message_approvals: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
    communication_templates: { findMany: jest.Mock };
    profiles: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      message_approvals: {
        findMany: jest.fn().mockResolvedValue([approval()]),
        findFirst: jest.fn().mockResolvedValue({ id: 'a-1' }),
        update: jest
          .fn()
          .mockResolvedValue(
            approval({ status: 'approved', reviewed_by: 'rev-1' }),
          ),
      },
      communication_templates: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { id: 'tpl-1', body_template: 'Hello', template_name: 'Welcome' },
          ]),
      },
      profiles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'user-1', full_name: 'Jane Doe' }]),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommunicationApprovalsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(CommunicationApprovalsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns [] when there are no approvals (no joins issued)', async () => {
    prisma.message_approvals.findMany.mockResolvedValueOnce([]);
    expect(await service.list(TENANT)).toEqual([]);
    expect(prisma.communication_templates.findMany).not.toHaveBeenCalled();
  });

  it('composes template body + requester name + zero recipients', async () => {
    const [item] = await service.list(TENANT);
    expect(item.communication.body).toBe('Hello');
    expect(item.communication.subject).toBe('Welcome');
    expect(item.communication.recipients).toEqual([{ count: 0 }]);
    expect(item.requested_by_profile.full_name).toBe('Jane Doe');
    expect(item.created_at).toBe('2026-06-05T10:00:00.000Z');
  });

  it('tolerates approvals with no message_id / requester', async () => {
    prisma.message_approvals.findMany.mockResolvedValueOnce([
      approval({ message_id: null, requested_by: null }),
    ]);
    const [item] = await service.list(TENANT);
    expect(item.communication.body).toBe('');
    expect(item.requested_by_profile.full_name).toBeNull();
  });

  it('review stamps status + reviewer + reviewed_at', async () => {
    const res = await service.review(TENANT, 'a-1', 'rev-1', {
      status: ApprovalDecision.APPROVED,
    });
    const data = prisma.message_approvals.update.mock.calls[0][0].data;
    expect(data.status).toBe('approved');
    expect(data.reviewed_by).toBe('rev-1');
    expect(data.reviewed_at).toBeInstanceOf(Date);
    expect(res.status).toBe('approved');
  });

  it('review throws NotFound when absent', async () => {
    prisma.message_approvals.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.review(TENANT, 'x', 'rev-1', {
        status: ApprovalDecision.REJECTED,
        rejectionReason: 'no',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
