import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { CommunicationTemplatesReadService } from './communication-templates-read.service';
import { PrismaService } from '../prisma/prisma.service';

const CREATED = new Date('2026-01-01T00:00:00.000Z');
const TENANT_WIDE = { tenantWide: true, organizationIds: [] };
const SCHOOL_SCOPE = { tenantWide: false, organizationIds: ['school-a'] };

describe('CommunicationTemplatesReadService', () => {
  let service: CommunicationTemplatesReadService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    communication_templates: { findMany: jest.Mock; count: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't-1' }),
      },
      communication_templates: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommunicationTemplatesReadService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(CommunicationTemplatesReadService);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns an empty list when the tenant has no templates', async () => {
    const res = await service.list('u-1', {}, undefined, TENANT_WIDE);
    expect(res).toEqual({
      data: [],
      meta: {
        total: 0,
        limit: 100,
        hasMore: false,
        nextCursor: null,
      },
    });
    expect(prisma.communication_templates.findMany).toHaveBeenCalledWith({
      where: { tenant_id: 't-1' },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: 101,
    });
  });

  it('uses the authenticated tenant snapshot without re-reading a mutable profile', async () => {
    const res = await service.list('u-1', {}, 'snapshot-tenant', TENANT_WIDE);
    expect(res.data).toEqual([]);
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    expect(prisma.communication_templates.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: 'snapshot-tenant' } }),
    );
  });

  it('honours offset page/limit and reconciles the total', async () => {
    prisma.communication_templates.findMany.mockResolvedValueOnce([
      {
        id: 'tpl-page-3',
        tenant_id: 't-1',
        template_name: 'Page Three',
        template_type: 'alert',
        body_template: 'Tagged page-three row',
        created_at: CREATED,
        updated_at: CREATED,
      },
    ]);
    prisma.communication_templates.count.mockResolvedValueOnce(201);

    const result = await service.list(
      'u-1',
      { page: 3, limit: 7 },
      undefined,
      TENANT_WIDE,
    );

    expect(result.data.map((row) => row.id)).toEqual(['tpl-page-3']);
    expect(result.meta).toEqual({
      total: 201,
      page: 3,
      limit: 7,
      hasMore: true,
    });
    expect(prisma.communication_templates.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 14, take: 7 }),
    );
  });

  it('maps a fully-populated row to the portal shape', async () => {
    prisma.communication_templates.findMany.mockResolvedValueOnce([
      {
        id: 'tpl-1',
        tenant_id: 't-1',
        organization_id: 'org-1',
        template_name: 'Welcome',
        template_type: 'announcement',
        subject_template: 'Hi',
        body_template: 'Hello {{name}}',
        variables: { name: 'string' },
        default_channels: ['email', 'sms'],
        requires_approval: true,
        is_active: false,
        created_by: 'creator-1',
        created_at: CREATED,
        updated_at: CREATED,
      },
    ]);
    prisma.communication_templates.count.mockResolvedValueOnce(1);
    const [row] = (await service.list('u-1', {}, undefined, TENANT_WIDE)).data;
    expect(row).toEqual({
      id: 'tpl-1',
      tenant_id: 't-1',
      organization_id: 'org-1',
      template_name: 'Welcome',
      template_type: 'announcement',
      subject_template: 'Hi',
      body_template: 'Hello {{name}}',
      variables: { name: 'string' },
      default_channels: ['email', 'sms'],
      requires_approval: true,
      is_active: false,
      created_by: 'creator-1',
      created_at: CREATED.toISOString(),
      updated_at: CREATED.toISOString(),
    });
  });

  it('applies defaults for null/non-array fields', async () => {
    prisma.communication_templates.findMany.mockResolvedValueOnce([
      {
        id: 'tpl-2',
        tenant_id: 't-1',
        organization_id: null,
        template_name: 'Bare',
        template_type: 'alert',
        subject_template: null,
        body_template: 'Body',
        variables: null,
        default_channels: null,
        requires_approval: null,
        is_active: null,
        created_by: null,
        created_at: '2026-02-02T00:00:00.000Z',
        updated_at: null,
      },
    ]);
    prisma.communication_templates.count.mockResolvedValueOnce(1);
    const [row] = (await service.list('u-1', {}, undefined, TENANT_WIDE)).data;
    expect(row.organization_id).toBeNull();
    expect(row.subject_template).toBeNull();
    expect(row.variables).toBeNull();
    expect(row.default_channels).toEqual([]);
    expect(row.requires_approval).toBe(false);
    expect(row.is_active).toBe(true);
    expect(row.created_by).toBeNull();
    expect(row.created_at).toBe('2026-02-02T00:00:00.000Z');
    expect(row.updated_at).toBe(new Date(0).toISOString());
  });

  it('throws when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.list('u-1', {}, undefined, TENANT_WIDE),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('throws when the profile tenant is null', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
    await expect(
      service.list('u-1', {}, undefined, TENANT_WIDE),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('shows a school sender only global and same-school templates', async () => {
    await service.list('u-1', {}, 't-1', SCHOOL_SCOPE);
    expect(prisma.communication_templates.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 't-1',
          AND: [
            {
              AND: [
                {
                  OR: [
                    { organization_id: { in: ['school-a'] } },
                    { organization_id: null },
                  ],
                },
              ],
            },
          ],
        },
      }),
    );
  });

  it('fails closed when route-authorizing organization scope is absent', async () => {
    await expect(service.list('u-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
