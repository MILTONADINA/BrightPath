import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { CommunicationsComposeService } from './communications-compose.service';
import { PrismaService } from '../prisma/prisma.service';

const TENANT = 't-1';
const row = (over: Record<string, unknown> = {}) => ({
  id: 'c-1',
  tenant_id: TENANT,
  subject: 'S',
  body: 'B',
  type: 'email',
  sender_id: 's-1',
  priority: null,
  status: 'draft',
  scheduled_at: null,
  sent_at: null,
  created_at: new Date('2026-06-05T09:00:00.000Z'),
  updated_at: new Date('2026-06-05T09:00:00.000Z'),
  ...over,
});

describe('CommunicationsComposeService', () => {
  let service: CommunicationsComposeService;
  let prisma: {
    communications: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    communication_recipients: { groupBy: jest.Mock; updateMany: jest.Mock };
    profiles: { findMany: jest.Mock };
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      communications: {
        findMany: jest.fn().mockResolvedValue([row()]),
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'c-1', status: 'draft' }),
        create: jest.fn().mockResolvedValue(row()),
        update: jest.fn().mockResolvedValue(row({ status: 'sent' })),
      },
      communication_recipients: {
        groupBy: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
      profiles: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { id: 's-1', full_name: 'Ada', avatar_url: null },
          ]),
      },
      // Array form: resolve each PrismaPromise in the batch.
      $transaction: jest.fn((ops) => Promise.all(ops)),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommunicationsComposeService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(CommunicationsComposeService);
  });

  afterEach(() => jest.clearAllMocks());

  it('list composes sender + counts, clamps the limit, and excludes deleted', async () => {
    const res = await service.list(TENANT, 9999);
    expect(prisma.communications.findMany.mock.calls[0][0].take).toBe(100);
    expect(prisma.communications.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: TENANT,
      NOT: { status: 'deleted' },
    });
    expect(res[0].profiles).toEqual({ full_name: 'Ada', avatar_url: null });
    expect(res[0]._count).toEqual({ recipients: 0, sent: 0, failed: 0 });
  });

  it('list floors the limit to at least 1', async () => {
    await service.list(TENANT, 0);
    expect(prisma.communications.findMany.mock.calls[0][0].take).toBe(1);
  });

  it('createDraft persists status draft + caller sender', async () => {
    await service.createDraft(TENANT, 's-1', { type: 'email', body: 'Hi' });
    const data = prisma.communications.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      type: 'email',
      subject: '',
      body: 'Hi',
      sender_id: 's-1',
      status: 'draft',
    });
  });

  it('createDraft nulls the sender when absent', async () => {
    await service.createDraft(TENANT, '', { type: 'email', body: 'Hi' });
    expect(
      prisma.communications.create.mock.calls[0][0].data.sender_id,
    ).toBeNull();
  });

  it('send stamps sent + marks pending recipients sent', async () => {
    const res = await service.send(TENANT, 'c-1');
    expect(prisma.communications.update.mock.calls[0][0].data.status).toBe(
      'sent',
    );
    expect(prisma.communication_recipients.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ delivery_status: 'pending' }),
      }),
    );
    expect(res).toEqual({ id: 'c-1' });
  });

  // F-040: the status flip + recipient fan-out must be one atomic transaction.
  it('send wraps both writes in a single $transaction', async () => {
    await service.send(TENANT, 'c-1');
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.$transaction.mock.calls[0][0]).toHaveLength(2);
  });

  it('send throws NotFound for an unknown communication', async () => {
    prisma.communications.findFirst.mockResolvedValueOnce(null);
    await expect(service.send(TENANT, 'x')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('send excludes soft-deleted rows (404s) so they cannot be resurrected', async () => {
    await service.send(TENANT, 'c-1').catch(() => undefined);
    expect(prisma.communications.findFirst.mock.calls[0][0].where).toEqual({
      id: 'c-1',
      tenant_id: TENANT,
      NOT: { status: 'deleted' },
    });
  });

  it('send rejects a non-draft communication with Conflict (no re-fan-out)', async () => {
    prisma.communications.findFirst.mockResolvedValueOnce({
      id: 'c-1',
      status: 'sent',
    });
    await expect(service.send(TENANT, 'c-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.communication_recipients.updateMany).not.toHaveBeenCalled();
  });

  it('softDelete stamps status deleted tenant-scoped', async () => {
    const res = await service.softDelete(TENANT, 'c-1');
    expect(prisma.communications.findFirst).toHaveBeenCalledWith({
      where: { id: 'c-1', tenant_id: TENANT, NOT: { status: 'deleted' } },
      select: { id: true, status: true },
    });
    expect(prisma.communications.update.mock.calls[0][0].data.status).toBe(
      'deleted',
    );
    expect(res).toEqual({ id: 'c-1' });
  });

  it('softDelete throws NotFound for an unknown communication', async () => {
    prisma.communications.findFirst.mockResolvedValueOnce(null);
    await expect(service.softDelete(TENANT, 'x')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
