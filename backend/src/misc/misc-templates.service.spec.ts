import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { MiscSmsTemplatesService } from './misc-sms-templates.service';
import { PrismaService } from '../prisma/prisma.service';

describe('MiscSmsTemplatesService', () => {
  let service: MiscSmsTemplatesService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    sms_templates: {
      findMany: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MiscSmsTemplatesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(MiscSmsTemplatesService);
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
  });

  it('throws Forbidden when no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
    await expect(service.list('u1')).rejects.toThrow(ForbiddenException);
  });

  it('list is tenant + active scoped, presents variables as []', async () => {
    prisma.sms_templates.findMany.mockResolvedValue([
      {
        id: 's1',
        tenant_id: 't1',
        name: 'N',
        category: null,
        content: 'hi',
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
    const res = await service.list('u1');
    expect(res[0].variables).toEqual([]);
    expect(res[0].category).toBe('');
    expect(prisma.sms_templates.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 't1', is_active: true }),
      }),
    );
  });

  it('present applies fallbacks for null category/is_active/timestamps', async () => {
    prisma.sms_templates.findMany.mockResolvedValue([
      {
        id: 's2',
        tenant_id: 't1',
        name: 'Bare',
        category: null,
        content: 'body',
        is_active: null,
        created_at: null,
        updated_at: null,
      },
    ]);

    const res = await service.list('u1', 'fees');

    expect(res[0].category).toBe('');
    expect(res[0].is_active).toBe(true);
    expect(typeof res[0].created_at).toBe('string');
    expect(typeof res[0].updated_at).toBe('string');
    expect(prisma.sms_templates.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ category: 'fees' }),
      }),
    );
  });

  it('create stamps the tenant and defaults category/active', async () => {
    prisma.sms_templates.create.mockResolvedValue({
      id: 's3',
      tenant_id: 't1',
      name: 'New',
      category: null,
      content: 'hi',
      is_active: true,
      created_at: new Date(),
      updated_at: new Date(),
    });

    const res = await service.create('u1', { name: 'New', content: 'hi' });

    const data = prisma.sms_templates.create.mock.calls[0][0].data;
    expect(data.tenant_id).toBe('t1');
    expect(data.category).toBeNull();
    expect(data.is_active).toBe(true);
    expect(res.id).toBe('s3');
  });

  it('update applies only the supplied fields', async () => {
    prisma.sms_templates.findFirst.mockResolvedValueOnce({ id: 's1' });
    prisma.sms_templates.update.mockResolvedValue({
      id: 's1',
      tenant_id: 't1',
      name: 'Renamed',
      category: 'fees',
      content: 'updated',
      is_active: false,
      created_at: new Date(),
      updated_at: new Date(),
    });

    await service.update('u1', 's1', {
      name: 'Renamed',
      category: 'fees',
      content: 'updated',
      is_active: false,
    });

    expect(prisma.sms_templates.update.mock.calls[0][0].where).toEqual({
      id: 's1',
      tenant_id: 't1',
    });
    const data = prisma.sms_templates.update.mock.calls[0][0].data;
    expect(data.name).toBe('Renamed');
    expect(data.category).toBe('fees');
    expect(data.content).toBe('updated');
    expect(data.is_active).toBe(false);
    expect(data.updated_at).toBeInstanceOf(Date);
  });

  it('update with an empty dto only stamps updated_at', async () => {
    prisma.sms_templates.findFirst.mockResolvedValueOnce({ id: 's1' });
    prisma.sms_templates.update.mockResolvedValue({
      id: 's1',
      tenant_id: 't1',
      name: 'Same',
      category: null,
      content: 'c',
      is_active: true,
      created_at: new Date(),
      updated_at: new Date(),
    });

    await service.update('u1', 's1', {});

    const data = prisma.sms_templates.update.mock.calls[0][0].data;
    expect(data.name).toBeUndefined();
    expect(data.category).toBeUndefined();
    expect(data.updated_at).toBeInstanceOf(Date);
  });

  it('update 404s when not in tenant', async () => {
    prisma.sms_templates.findFirst.mockResolvedValueOnce(null);
    await expect(service.update('u1', 's1', { name: 'X' })).rejects.toThrow(
      NotFoundException,
    );
  });

  it('remove 404s when the template is not in the tenant', async () => {
    prisma.sms_templates.findFirst.mockResolvedValueOnce(null);
    await expect(service.remove('u1', 's1')).rejects.toThrow(NotFoundException);
    expect(prisma.sms_templates.update).not.toHaveBeenCalled();
  });

  it('remove soft-deletes via is_active=false', async () => {
    prisma.sms_templates.findFirst.mockResolvedValueOnce({ id: 's1' });
    prisma.sms_templates.update.mockResolvedValue({});
    const res = await service.remove('u1', 's1');
    expect(res).toEqual({ success: true });
    expect(prisma.sms_templates.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 's1', tenant_id: 't1' },
        data: expect.objectContaining({ is_active: false }),
      }),
    );
  });
});
