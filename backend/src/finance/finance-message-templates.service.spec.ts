import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { FinanceMessageTemplatesService } from './finance-message-templates.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';
const row = {
  id: 'm-1',
  tenant_id: T,
  name: 'Reminder',
  subject: 'Hi',
  body: 'Pay up',
  channel: ['sms'],
  variables: ['name'],
  is_default: false,
  created_at: null,
};

describe('FinanceMessageTemplatesService', () => {
  let service: FinanceMessageTemplatesService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    message_templates: {
      findMany: jest.Mock;
      count: jest.Mock;
      create: jest.Mock;
      updateMany: jest.Mock;
      findFirst: jest.Mock;
      deleteMany: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      message_templates: {
        findMany: jest.fn().mockResolvedValue([row]),
        count: jest.fn().mockResolvedValue(1),
        create: jest.fn().mockResolvedValue(row),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue(row),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceMessageTemplatesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinanceMessageTemplatesService);
  });

  afterEach(() => jest.clearAllMocks());

  it('list maps channel[0] → type and filters by type', async () => {
    const res = await service.list(U, { type: 'sms' });
    expect(res.data[0]).toMatchObject({
      id: 'm-1',
      type: 'sms',
      variables: ['name'],
    });
    expect(prisma.message_templates.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: T,
      channel: { has: 'sms' },
    });
    expect(prisma.message_templates.count.mock.calls[0][0].where).toEqual({
      tenant_id: T,
      channel: { has: 'sms' },
    });
  });

  it('list returns one bounded page with a stable continuation (INV-TRUTH-022)', async () => {
    const rows = [1, 2, 3].map((i) => ({ ...row, id: `m-${i}` }));
    prisma.message_templates.findMany.mockResolvedValueOnce(rows);
    prisma.message_templates.count.mockResolvedValueOnce(3);
    const res = await service.list(U, { limit: 2 });
    expect(prisma.message_templates.findMany.mock.calls[0][0]).toMatchObject({
      take: 3,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    });
    expect(res.data.map((r) => r.id)).toEqual(['m-1', 'm-2']);
    expect(res.meta).toMatchObject({ total: 3, limit: 2, hasMore: true });
    expect(res.meta.nextCursor).toEqual(expect.any(String));
  });

  it('list clamps the page size to 100 rows', async () => {
    await service.list(U, { limit: 9999 });
    expect(prisma.message_templates.findMany.mock.calls[0][0].take).toBe(101);
  });

  it('create writes type into channel[] + falls back to type for category', async () => {
    await service.create(U, { name: 'T', type: 'email', body: 'B' });
    expect(prisma.message_templates.create.mock.calls[0][0].data).toMatchObject(
      {
        tenant_id: T,
        category: 'email',
        channel: ['email'],
        body: 'B',
      },
    );
  });

  it('create persists an explicit category distinct from the channel', async () => {
    await service.create(U, {
      name: 'T',
      type: 'email',
      category: 'Academic',
      body: 'B',
    });
    expect(prisma.message_templates.create.mock.calls[0][0].data).toMatchObject(
      {
        category: 'Academic',
        channel: ['email'],
      },
    );
  });

  it('update remaps type→channel, keeps category independent + 404s', async () => {
    await service.update(U, 'm-1', { type: 'whatsapp', name: 'N' });
    const data = prisma.message_templates.updateMany.mock.calls[0][0].data;
    expect(data).toMatchObject({ channel: ['whatsapp'], name: 'N' });
    // type no longer clobbers the category column
    expect(data.category).toBeUndefined();
    prisma.message_templates.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(service.update(U, 'm-x', { name: 'x' })).rejects.toThrow(
      NotFoundException,
    );
  });

  it('update persists an explicit category when provided', async () => {
    await service.update(U, 'm-1', { category: 'Finance' });
    const data = prisma.message_templates.updateMany.mock.calls[0][0].data;
    expect(data.category).toBe('Finance');
  });

  it('remove 404s when nothing deleted', async () => {
    expect(await service.remove(U, 'm-1')).toEqual({ success: true });
    prisma.message_templates.deleteMany.mockResolvedValueOnce({ count: 0 });
    await expect(service.remove(U, 'm-x')).rejects.toThrow(NotFoundException);
  });

  it('degrades without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect((await service.list(U)).data).toEqual([]);
    await expect(service.create(U, {} as any)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.remove(U, 'm-1')).rejects.toThrow(ForbiddenException);
  });

  it('update rejects without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    await expect(service.update(U, 'm-1', { name: 'x' })).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('toDto applies fallbacks for null channel/subject/variables/is_default', async () => {
    prisma.message_templates.findMany.mockResolvedValueOnce([
      {
        id: 'm-2',
        tenant_id: T,
        name: 'Bare',
        subject: null,
        body: 'B',
        channel: [],
        variables: null,
        is_default: null,
        created_at: null,
      },
    ]);
    const res = await service.list(U);
    expect(res.data[0]).toMatchObject({
      type: 'email',
      variables: [],
      is_default: false,
    });
    expect(res.data[0].subject).toBeUndefined();
    // no type → no channel filter
    expect(prisma.message_templates.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: T,
    });
  });

  it('create defaults subject/variables/is_default when omitted', async () => {
    await service.create(U, { name: 'T', type: 'email', body: 'B' } as any);
    const data = prisma.message_templates.create.mock.calls[0][0].data;
    expect(data.subject).toBeNull();
    expect(data.variables).toEqual([]);
    expect(data.is_default).toBe(false);
  });

  it('update sets each optional field only when supplied', async () => {
    await service.update(U, 'm-1', {
      subject: 'New subj',
      body: 'New body',
      variables: ['x'],
      is_default: true,
    } as any);
    const data = prisma.message_templates.updateMany.mock.calls[0][0].data;
    expect(data).toMatchObject({
      subject: 'New subj',
      body: 'New body',
      variables: ['x'],
      is_default: true,
    });
    expect(data).not.toHaveProperty('channel');
    expect(data).not.toHaveProperty('name');
  });
});
