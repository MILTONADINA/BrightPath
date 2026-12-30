import { AuditDisclosureGuard } from '../audit/audit-disclosure.guard';
import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { PlatformInsightsController } from './platform-insights.controller';
import { PlatformInsightsService } from './platform-insights.service';
import { PlatformRevenueFxService } from './platform-revenue-fx.service';
import { PlatformStatsService } from './platform-stats.service';

const rows = Array.from({ length: 201 }, (_, index) => ({
  id: `audit-${index + 1}`,
  tenant_id: null,
  user_id: null,
  action: `TAGGED_ACTION_${index + 1}`,
  // Feature 37 FR-002: only control-plane resource types are searchable.
  resource_type: 'Tenant',
  resource_id: null,
  changes: { tag: `beyond-page-${index + 1}` },
  ip_address: null,
  user_agent: null,
  status: 'success',
  error_message: null,
  created_at: new Date(2026, 0, 1, 0, 0, index),
  updated_at: null,
}));

const prisma = {
  audit_logs: {
    count: jest.fn().mockResolvedValue(rows.length),
    findMany: jest
      .fn()
      .mockImplementation(
        (query: { cursor?: { id: string }; skip?: number; take: number }) => {
          const cursorIndex = query.cursor
            ? rows.findIndex((row) => row.id === query.cursor?.id)
            : -1;
          const start = cursorIndex >= 0 ? cursorIndex + (query.skip ?? 0) : 0;
          return rows.slice(start, start + query.take);
        },
      ),
  },
};

describe('GET /platform/audit-logs/search pagination contract', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [PlatformInsightsController],
      providers: [
        PlatformInsightsService,
        { provide: PrismaService, useValue: prisma },
        { provide: PlatformStatsService, useValue: {} },
        { provide: PlatformRevenueFxService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest().user = {
            sub: 'platform-user',
          };
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      // Feature 78 FR-013: the platform disclosure guard is proved in
      // security-audit-fr-013.spec.ts; this spec proves pagination only.
      .overrideGuard(AuditDisclosureGuard)
      .useValue({ canActivate: () => true })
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

  it('returns all 201 uniquely tagged matches through the real route', async () => {
    const collected: Array<{
      id: string;
      action: string;
      metadata: unknown;
      payload_redacted: boolean;
    }> = [];
    let after: string | undefined;
    let total = 0;
    do {
      const response = await request(app.getHttpServer())
        .get('/api/v1/platform/audit-logs/search')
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
    expect([
      collected[0].action,
      collected[99].action,
      collected[200].action,
    ]).toEqual(['TAGGED_ACTION_1', 'TAGGED_ACTION_100', 'TAGGED_ACTION_201']);
    // Feature 37 FR-001: the operator receives metadata only, never the payload.
    expect(collected.every((row) => row.metadata === null)).toBe(true);
    expect(JSON.stringify(collected)).not.toContain('beyond-page-');
    expect(total).toBe(collected.length);
  });

  it('FR-002: the operator route returns no payload for any control-plane row', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/platform/audit-logs/search')
      .query({ limit: 100 })
      .expect(200);

    expect(response.body.data.length).toBeGreaterThan(0);
    for (const row of response.body.data) {
      expect(row.metadata).toBeNull();
      expect(row.old_values).toBeNull();
      expect(row.new_values).toBeNull();
      expect(row.ip_address).toBeNull();
      expect(row.user_agent).toBeNull();
      expect(row.payload_redacted).toBe(true);
    }
    expect(JSON.stringify(response.body)).not.toContain('beyond-page-');
  });
});
