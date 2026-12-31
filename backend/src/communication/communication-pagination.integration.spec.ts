import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request = require('supertest');
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { CommunicationApprovalsController } from './communication-approvals.controller';
import { CommunicationApprovalsService } from './communication-approvals.service';
import { CommunicationTemplatesReadController } from './communication-templates-read.controller';
import { CommunicationTemplatesReadService } from './communication-templates-read.service';
import { seededCommCapabilityProviders } from './comm-seeded-grants.spec-helper';

const templates = Array.from({ length: 201 }, (_, index) => ({
  id: `template-${index + 1}`,
  tenant_id: 'tenant-1',
  organization_id: null,
  template_name: `Template ${index + 1}`,
  template_type: 'announcement',
  subject_template: null,
  body_template: `Tagged template body ${index + 1}`,
  variables: null,
  default_channels: ['email'],
  requires_approval: true,
  is_active: true,
  created_by: 'user-1',
  created_at: new Date(2026, 0, 1, 0, 0, index),
  updated_at: new Date(2026, 0, 1, 0, 0, index),
}));

const approvals = [
  ...Array.from({ length: 100 }, (_, index) => ({
    id: `reviewed-${index + 1}`,
    tenant_id: 'tenant-1',
    message_id: `template-${index + 1}`,
    requested_by: 'user-1',
    status: 'approved',
    created_at: new Date(2026, 1, 1, 0, 0, index),
    updated_at: new Date(2026, 1, 1, 0, 0, index),
    reviewed_at: new Date(2026, 1, 2),
    expires_at: null,
  })),
  ...Array.from({ length: 101 }, (_, index) => ({
    id: `pending-${index + 1}`,
    tenant_id: 'tenant-1',
    message_id: `template-${index + 1}`,
    requested_by: 'user-1',
    status: 'pending',
    created_at: new Date(2026, 0, 1, 0, 0, index),
    updated_at: new Date(2026, 0, 1, 0, 0, index),
    reviewed_at: null,
    expires_at: null,
  })),
];

function sliceAtCursor<T extends { id: string }>(
  rows: T[],
  query: { cursor?: { id: string }; skip?: number; take: number },
) {
  const cursorIndex = query.cursor
    ? rows.findIndex((row) => row.id === query.cursor?.id)
    : -1;
  const start = cursorIndex >= 0 ? cursorIndex + (query.skip ?? 0) : 0;
  return rows.slice(start, start + query.take);
}

const prisma = {
  $queryRaw: jest.fn().mockImplementation((sql: Prisma.Sql) => {
    const text = sql.strings.join(' ');
    const status = sql.values.find(
      (value) => value === 'pending' || value === 'approved',
    ) as string | undefined;
    const filtered = approvals.filter(
      (row) => !status || row.status === status,
    );
    if (text.includes('COUNT(*)')) return [{ total: BigInt(filtered.length) }];
    const take = sql.values.at(-1) as number;
    const offsetMarker = text.includes('OFFSET');
    const cursorId = sql.values.find(
      (value) =>
        typeof value === 'string' &&
        (value.startsWith('pending-') || value.startsWith('reviewed-')),
    ) as string | undefined;
    const start = offsetMarker
      ? ((sql.values.at(-2) as number) ?? 0)
      : cursorId
        ? Math.max(
            0,
            filtered.findIndex(({ id }) => id === cursorId),
          )
        : 0;
    return filtered.slice(start, start + take).map((approval) => {
      const template = templates.find(({ id }) => id === approval.message_id);
      return {
        ...approval,
        _template_body: template?.body_template ?? null,
        _template_subject: template?.template_name ?? null,
      };
    });
  }),
  profiles: {
    findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
    findMany: jest
      .fn()
      .mockResolvedValue([{ id: 'user-1', full_name: 'Requester One' }]),
  },
  communication_templates: {
    count: jest.fn().mockResolvedValue(templates.length),
    findMany: jest.fn().mockImplementation((query) => {
      const ids = query.where?.id?.in as string[] | undefined;
      if (ids) return templates.filter((row) => ids.includes(row.id));
      return sliceAtCursor(templates, query);
    }),
  },
  message_approvals: {
    count: jest
      .fn()
      .mockImplementation(
        ({ where }) =>
          approvals.filter(
            (row) => !where.status || row.status === where.status,
          ).length,
      ),
    findMany: jest.fn().mockImplementation((query) => {
      const filtered = approvals.filter(
        (row) => !query.where.status || row.status === query.where.status,
      );
      return sliceAtCursor(filtered, query);
    }),
  },
};

describe('communication aggregate pagination contracts', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [
        CommunicationTemplatesReadController,
        CommunicationApprovalsController,
      ],
      providers: [
        CommunicationTemplatesReadService,
        CommunicationApprovalsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: { log: jest.fn() } },
        ...seededCommCapabilityProviders('tenant-1', 'user-1', [
          'communication.message.send',
          'communication.broadcast.send',
        ]),
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest().user = {
            sub: 'user-1',
            tenant_id: 'tenant-1',
          };
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest();
          req.organizationScope = { tenantWide: true, organizationIds: [] };
          req.authorizedRoleRows = [
            { role: 'principal', organization_id: null },
          ];
          req.authorizedRoles = ['principal'];
          return true;
        },
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => app.close());

  it('returns all 201 tagged templates through the real route', async () => {
    const collected: Array<{ id: string }> = [];
    let after: string | undefined;
    let total = 0;
    do {
      const response = await request(app.getHttpServer())
        .get('/api/v1/communication/templates')
        .query({ limit: 100, ...(after ? { after } : {}) })
        .expect(200);
      collected.push(...response.body.data);
      total = response.body.meta.total;
      after = response.body.meta.hasMore
        ? response.body.meta.nextCursor
        : undefined;
    } while (after);

    expect(collected).toHaveLength(201);
    expect(new Set(collected.map((row) => row.id)).size).toBe(201);
    expect([collected[0].id, collected[99].id, collected[200].id]).toEqual([
      'template-1',
      'template-100',
      'template-201',
    ]);
    expect(total).toBe(collected.length);
  });

  it('returns all pending work while excluding 100 newer reviewed rows', async () => {
    const first = await request(app.getHttpServer())
      .get('/api/v1/communication/approvals')
      .query({ limit: 100 })
      .expect(200);
    const second = await request(app.getHttpServer())
      .get('/api/v1/communication/approvals')
      .query({ limit: 100, after: first.body.meta.nextCursor })
      .expect(200);
    const rows = [...first.body.data, ...second.body.data];

    expect(rows).toHaveLength(101);
    expect(new Set(rows.map((row) => row.id)).size).toBe(101);
    expect([rows[0].id, rows[99].id, rows[100].id]).toEqual([
      'pending-1',
      'pending-100',
      'pending-101',
    ]);
    expect(rows.every((row) => row.status === 'pending')).toBe(true);
    expect(rows.some((row) => row.id.startsWith('reviewed-'))).toBe(false);
    expect(first.body.meta.total).toBe(rows.length);
    expect(second.body.meta.total).toBe(rows.length);
  });

  it('honours explicit status and limit on approval history reads', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/communication/approvals')
      .query({ status: 'approved', page: 1, limit: 7 })
      .expect(200);

    expect(response.body.data).toHaveLength(7);
    expect(response.body.data[0].id).toBe('reviewed-1');
    expect(response.body.meta).toEqual({
      total: 100,
      page: 1,
      limit: 7,
      hasMore: true,
    });
  });
});
