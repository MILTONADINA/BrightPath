import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ReportTemplatesService } from './report-templates.service';
import { PrismaService } from '../prisma/prisma.service';
import { encodeCreatedAtCursor } from '../common/keyset-pagination.helper';

describe('ReportTemplatesService', () => {
  let service: ReportTemplatesService;
  const prisma = {
    report_templates: {
      findMany: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportTemplatesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(ReportTemplatesService);
    jest.clearAllMocks();
  });

  it('throws Forbidden when no tenant', async () => {
    await expect(service.list()).rejects.toThrow(ForbiddenException);
  });

  it('create packs portal fields into settings and presents them back', async () => {
    prisma.report_templates.create.mockResolvedValue({
      id: 'r1',
      tenant_id: 't1',
      name: 'My report',
      type: 'finance',
      settings: { description: 'd', is_public: true },
      is_active: true,
      created_by: 'u1',
      created_at: new Date(),
      updated_at: new Date(),
    });
    const res = await service.create('t1', 'u1', {
      name: 'My report',
      report_type: 'finance',
      description: 'd',
      is_public: true,
    });
    expect(res.report_type).toBe('finance');
    expect(res.is_public).toBe(true);
    expect(prisma.report_templates.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ tenant_id: 't1', created_by: 'u1' }),
      }),
    );
  });

  it('list returns active templates for the tenant, presented', async () => {
    prisma.report_templates.findMany.mockResolvedValue([
      {
        id: 'r1',
        tenant_id: 't1',
        name: 'Active',
        type: 'finance',
        settings: { description: 'd', is_public: true },
        is_active: true,
        created_by: 'u1',
        created_at: new Date('2026-01-01T00:00:00Z'),
        updated_at: new Date('2026-01-02T00:00:00Z'),
      },
      {
        // null settings + null timestamps -> exercises present() fallbacks.
        id: 'r2',
        tenant_id: 't1',
        name: 'Bare',
        type: 'custom',
        settings: null,
        is_active: true,
        created_by: null,
        created_at: null,
        updated_at: null,
      },
    ]);

    const page = await service.list('t1');
    const res = page.data;

    expect(prisma.report_templates.findMany).toHaveBeenCalledWith({
      where: { tenant_id: 't1', is_active: true },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: 101,
    });
    expect(page.meta).toEqual({ limit: 100, hasMore: false, nextCursor: null });
    expect(res).toHaveLength(2);
    expect(res[0]).toMatchObject({
      id: 'r1',
      is_public: true,
      description: 'd',
    });
    expect(res[1]).toMatchObject({
      id: 'r2',
      is_public: false,
      description: null,
    });
    expect(typeof res[1].created_at).toBe('string');
    expect(typeof res[1].updated_at).toBe('string');
  });

  describe('list keyset paging', () => {
    const UUID_2 = '00000000-0000-4000-8000-000000000002';
    const UUID_3 = '00000000-0000-4000-8000-000000000003';
    const row = (id: string) => ({
      id,
      tenant_id: 't1',
      name: id,
      type: 'custom',
      settings: null,
      is_active: true,
      created_by: null,
      created_at: new Date('2026-01-01T00:00:00Z'),
      updated_at: new Date('2026-01-01T00:00:00Z'),
    });

    it('returns hasMore and a cursor naming the last returned row', async () => {
      prisma.report_templates.findMany.mockResolvedValueOnce([
        row('r1'),
        row('r2'),
        row('r3'),
      ]);

      const page = await service.list('t1', { limit: 2 });

      expect(prisma.report_templates.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 3 }),
      );
      expect(page.data.map((t) => t.id)).toEqual(['r1', 'r2']);
      expect(page.meta.hasMore).toBe(true);
      expect(
        JSON.parse(
          Buffer.from(page.meta.nextCursor as string, 'base64url').toString(
            'utf8',
          ),
        ),
      ).toEqual({ version: 2, id: 'r2' });
    });

    it('resumes strictly after the cursor row and checks it belongs to the tenant', async () => {
      prisma.report_templates.findFirst.mockResolvedValueOnce({ id: UUID_2 });
      prisma.report_templates.findMany.mockResolvedValueOnce([row('r3')]);
      const after = encodeCreatedAtCursor({ id: UUID_2, created_at: null });

      const page = await service.list('t1', { limit: 2, after });

      expect(prisma.report_templates.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: 't1', id: UUID_2 },
        select: { id: true },
      });
      expect(prisma.report_templates.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 3, cursor: { id: UUID_2 }, skip: 1 }),
      );
      expect(page.meta).toEqual({ limit: 2, hasMore: false, nextCursor: null });
    });

    it('rejects a cursor that names no template of the tenant', async () => {
      prisma.report_templates.findFirst.mockResolvedValueOnce(null);
      const after = encodeCreatedAtCursor({ id: UUID_3, created_at: null });

      await expect(service.list('t1', { after })).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.report_templates.findMany).not.toHaveBeenCalled();
    });
  });

  it('update 404s when not in tenant', async () => {
    prisma.report_templates.findFirst.mockResolvedValueOnce(null);
    await expect(service.update('t1', 'r1', { name: 'X' })).rejects.toThrow(
      NotFoundException,
    );
  });

  it('update merges new fields over prior settings and presents the row', async () => {
    prisma.report_templates.findFirst.mockResolvedValueOnce({
      id: 'r1',
      tenant_id: 't1',
      name: 'Old name',
      type: 'finance',
      settings: { description: 'old', filters: { a: 1 }, is_public: true },
      is_active: true,
      created_by: 'u1',
      created_at: new Date('2026-01-01T00:00:00Z'),
      updated_at: new Date('2026-01-01T00:00:00Z'),
    });
    prisma.report_templates.updateMany.mockResolvedValue({ count: 1 });
    prisma.report_templates.findFirst.mockResolvedValueOnce({
      id: 'r1',
      tenant_id: 't1',
      name: 'New name',
      type: 'attendance',
      settings: { description: 'new', filters: { a: 1 }, is_public: true },
      is_active: true,
      created_by: 'u1',
      created_at: new Date('2026-01-01T00:00:00Z'),
      updated_at: new Date('2026-02-01T00:00:00Z'),
    });

    const res = await service.update('t1', 'r1', {
      name: 'New name',
      report_type: 'attendance',
      description: 'new',
    });

    expect(res).toMatchObject({ name: 'New name', report_type: 'attendance' });
    const call = prisma.report_templates.updateMany.mock.calls[0][0];
    expect(call.where).toEqual({
      id: 'r1',
      tenant_id: 't1',
      is_active: true,
    });
    expect(call.data.name).toBe('New name');
    expect(call.data.type).toBe('attendance');
    // prior filters carried forward because dto did not override them.
    expect(call.data.settings).toMatchObject({
      description: 'new',
      filters: { a: 1 },
      is_public: true,
    });
  });

  it('update leaves name/type untouched when the dto omits them', async () => {
    prisma.report_templates.findFirst.mockResolvedValueOnce({
      id: 'r1',
      tenant_id: 't1',
      name: 'Keep',
      type: 'finance',
      settings: {},
      is_active: true,
      created_by: 'u1',
      created_at: new Date(),
      updated_at: new Date(),
    });
    prisma.report_templates.updateMany.mockResolvedValue({ count: 1 });
    prisma.report_templates.findFirst.mockResolvedValueOnce({
      id: 'r1',
      tenant_id: 't1',
      name: 'Keep',
      type: 'finance',
      settings: {},
      is_active: true,
      created_by: 'u1',
      created_at: new Date(),
      updated_at: new Date(),
    });

    await service.update('t1', 'r1', { is_public: true });

    const call = prisma.report_templates.updateMany.mock.calls[0][0];
    expect(call.data.name).toBeUndefined();
    expect(call.data.type).toBeUndefined();
    expect(call.data.settings.is_public).toBe(true);
  });

  it('remove 404s when the template is not in the tenant', async () => {
    prisma.report_templates.findFirst.mockResolvedValueOnce(null);
    await expect(service.remove('t1', 'r1')).rejects.toThrow(NotFoundException);
    expect(prisma.report_templates.updateMany).not.toHaveBeenCalled();
  });

  it('remove soft-deletes via is_active=false', async () => {
    prisma.report_templates.findFirst.mockResolvedValueOnce({ id: 'r1' });
    prisma.report_templates.updateMany.mockResolvedValue({ count: 1 });
    const res = await service.remove('t1', 'r1');
    expect(res).toEqual({ success: true });
    expect(prisma.report_templates.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'r1', tenant_id: 't1', is_active: true },
        data: expect.objectContaining({ is_active: false }),
      }),
    );
  });
});
