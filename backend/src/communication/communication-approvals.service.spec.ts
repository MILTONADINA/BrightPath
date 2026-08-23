import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException } from '@nestjs/common';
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
      count: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
      create: jest.Mock;
    };
    communication_templates: { findMany: jest.Mock; findFirst: jest.Mock };
    profiles: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      message_approvals: {
        findMany: jest.fn().mockResolvedValue([approval()]),
        count: jest.fn().mockResolvedValue(1),
        // 1st call = existence read; 2nd call = post-claim re-read.
        findFirst: jest
          .fn()
          .mockResolvedValueOnce({ id: 'a-1' })
          .mockResolvedValueOnce(
            approval({ status: 'approved', reviewed_by: 'rev-1' }),
          ),
        update: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn().mockResolvedValue(approval()),
      },
      communication_templates: {
        findFirst: jest.fn().mockResolvedValue({ id: 'tpl-1' }),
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
    prisma.message_approvals.count.mockResolvedValueOnce(0);
    expect(await service.list(TENANT)).toEqual({
      data: [],
      meta: {
        total: 0,
        limit: 100,
        hasMore: false,
        nextCursor: null,
      },
    });
    expect(prisma.communication_templates.findMany).not.toHaveBeenCalled();
  });

  it('queries pending rows by default and honours an explicit status + limit', async () => {
    await service.list(TENANT);
    expect(prisma.message_approvals.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, status: 'pending' },
        take: 101,
      }),
    );

    await service.list(TENANT, { status: 'approved', page: 2, limit: 7 });
    expect(prisma.message_approvals.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, status: 'approved' },
        skip: 7,
        take: 7,
      }),
    );
  });

  it('composes template body + requester name + zero recipients', async () => {
    const [item] = (await service.list(TENANT)).data;
    expect(item.communication.body).toBe('Hello');
    expect(item.communication.subject).toBe('Welcome');
    expect(item.communication.recipients).toEqual([{ count: 0 }]);
    expect(item.requested_by_profile.full_name).toBe('Jane Doe');
    expect(item.created_at).toBe('2026-06-05T10:00:00.000Z');
    expect(prisma.profiles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: ['user-1'] }, tenant_id: TENANT },
      }),
    );
  });

  it('tolerates approvals with no message_id / requester', async () => {
    prisma.message_approvals.findMany.mockResolvedValueOnce([
      approval({ message_id: null, requested_by: null }),
    ]);
    const [item] = (await service.list(TENANT)).data;
    expect(item.communication.body).toBe('');
    expect(item.requested_by_profile.full_name).toBeNull();
  });

  it('review stamps status + reviewer + reviewed_at (compare-and-set)', async () => {
    const res = await service.review(TENANT, 'a-1', 'rev-1', {
      status: ApprovalDecision.APPROVED,
    });
    const call = prisma.message_approvals.updateMany.mock.calls[0][0];
    expect(call.where).toEqual({
      id: 'a-1',
      tenant_id: TENANT,
      status: 'pending',
    });
    expect(call.data.status).toBe('approved');
    expect(call.data.reviewed_by).toBe('rev-1');
    expect(call.data.reviewed_at).toBeInstanceOf(Date);
    expect(res.status).toBe('approved');
  });

  it('review throws 409 when already reviewed concurrently', async () => {
    prisma.message_approvals.findFirst.mockReset();
    prisma.message_approvals.findFirst.mockResolvedValue({ id: 'a-1' });
    prisma.message_approvals.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      service.review(TENANT, 'a-1', 'rev-1', {
        status: ApprovalDecision.APPROVED,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('review throws NotFound when absent', async () => {
    prisma.message_approvals.findFirst.mockReset();
    prisma.message_approvals.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.review(TENANT, 'x', 'rev-1', {
        status: ApprovalDecision.REJECTED,
        rejectionReason: 'no',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('create stamps the caller tenant + requester, status pending', async () => {
    await service.create(TENANT, 'user-9', {
      messageId: 'tpl-1',
      reviewerRole: 'principal',
      expiresAt: '2026-07-01T00:00:00.000Z',
    });
    const data = prisma.message_approvals.create.mock.calls[0][0].data;
    expect(data.tenant_id).toBe(TENANT);
    expect(data.requested_by).toBe('user-9');
    expect(data.reviewer_role).toBe('principal');
    expect(data.status).toBe('pending');
    expect(data.expires_at).toBeInstanceOf(Date);
  });

  it('rejects a template outside the caller tenant before creating approval', async () => {
    prisma.communication_templates.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.create(TENANT, 'user-9', {
        messageId: 'foreign-template',
        reviewerRole: 'principal',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.communication_templates.findFirst).toHaveBeenCalledWith({
      where: { id: 'foreign-template', tenant_id: TENANT },
      select: { id: true },
    });
    expect(prisma.message_approvals.create).not.toHaveBeenCalled();
  });

  it('create defaults expires_at to null when omitted', async () => {
    await service.create(TENANT, 'user-9', {
      messageId: 'tpl-1',
      reviewerRole: 'principal',
    });
    expect(
      prisma.message_approvals.create.mock.calls[0][0].data.expires_at,
    ).toBeNull();
  });
});
