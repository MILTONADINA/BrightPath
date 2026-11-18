import request from 'supertest';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { RolesContextsController } from '../../auth/roles-contexts.controller';
import * as scope from '../../auth/role-context-scope.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { RecentReauthGuard } from '../../auth/recent-reauth.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { HttpExceptionFilter } from '../filters/http-exception.filter';
import { ResponseInterceptor } from '../interceptors/response.interceptor';
import { BrightPathValidationPipe } from './brightpath-validation.pipe';

/**
 * Feature 53 US-53.2 on a REAL auth route: the success body equals the
 * response DTO even when the helper returns more, and a failing validation is
 * a typed envelope (stable code, correlation id, safe field paths, no value).
 */
describe('US-53.2 auth role-context route returns only its DTO and a typed failure', () => {
  let app: INestApplication;
  const ROW = {
    id: '11111111-1111-4111-8111-111111111111',
    user_id: '22222222-2222-4222-8222-222222222222',
    tenant_id: '33333333-3333-4333-8333-333333333333',
    organization_id: null,
    role: 'teacher',
    department: null,
    title: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  };
  const allow = {
    canActivate: (context: ExecutionContext) => {
      context.switchToHttp().getRequest().user = {
        sub: 'actor-1',
        tenant_id: ROW.tenant_id,
      };
      return true;
    },
  };
  let createSpy: jest.SpyInstance;

  beforeAll(async () => {
    jest.spyOn(scope, 'listRoleContextsInActorScope').mockResolvedValue({
      items: [{ ...ROW, internal_grant_note: 'never shipped' }],
      hasMore: false,
      nextCursor: null,
      debug_sql: 'never shipped',
    } as never);
    createSpy = jest
      .spyOn(scope, 'createRoleContextInActorScope')
      .mockResolvedValue(ROW as never);
    const moduleRef = await Test.createTestingModule({
      controllers: [RolesContextsController],
      providers: [
        { provide: PrismaService, useValue: {} },
        { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(allow)
      .overrideGuard(RolesGuard)
      .useValue(allow)
      .overrideGuard(RecentReauthGuard)
      .useValue(allow)
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    await app.close();
  });

  it('US-53.2 GET /auth/roles/contexts drops fields beyond the page DTO', async () => {
    const response = await request(app.getHttpServer())
      .get('/auth/roles/contexts')
      .expect(200);
    expect(response.body.data).not.toHaveProperty('debug_sql');
    expect(response.body.data.items[0]).not.toHaveProperty(
      'internal_grant_note',
    );
    expect(response.body.data.items[0].id).toBe(ROW.id);
  });

  it('US-53.2 a body tenant_id is a typed failure that echoes no value and writes nothing', async () => {
    const hostile = 'tenant-value-that-must-not-echo';
    const response = await request(app.getHttpServer())
      .post('/auth/roles/contexts')
      .send({ user_id: ROW.user_id, role: 'teacher', tenant_id: hostile })
      .expect(400);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe(
      'VALIDATION.FIELD.AUTHORITY_REJECTED',
    );
    expect(typeof response.body.error.request_id).toBe('string');
    expect(response.body.error.details.fields).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: 'tenant_id',
          code: 'VALIDATION.FIELD.AUTHORITY_REJECTED',
        }),
      ]),
    );
    expect(JSON.stringify(response.body)).not.toContain(hostile);
    expect(createSpy).not.toHaveBeenCalled();
  });
});
