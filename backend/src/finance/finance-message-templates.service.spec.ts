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
    const res = await service.list(U, 'sms');
    expect(res[0]).toMatchObject({
      id: 'm-1',
      type: 'sms',
      variables: ['name'],
    });
    expect(prisma.message_templates.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: T,
      channel: { has: 'sms' },
    });
  });

  it('create writes type into channel[] + category', async () => {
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

  it('update remaps type→channel/category + 404s', async () => {
    await service.update(U, 'm-1', { type: 'whatsapp', name: 'N' });
    const data = prisma.message_templates.updateMany.mock.calls[0][0].data;
    expect(data).toMatchObject({
      channel: ['whatsapp'],
      category: 'whatsapp',
      name: 'N',
    });
    prisma.message_templates.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(service.update(U, 'm-x', { name: 'x' })).rejects.toThrow(
      NotFoundException,
    );
  });

  it('remove 404s when nothing deleted', async () => {
    expect(await service.remove(U, 'm-1')).toEqual({ success: true });
    prisma.message_templates.deleteMany.mockResolvedValueOnce({ count: 0 });
    await expect(service.remove(U, 'm-x')).rejects.toThrow(NotFoundException);
  });

  it('degrades without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect(await service.list(U)).toEqual([]);
    await expect(service.create(U, {} as any)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.remove(U, 'm-1')).rejects.toThrow(ForbiddenException);
  });
});
