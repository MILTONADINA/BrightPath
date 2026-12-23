import 'reflect-metadata';
import {
  Controller,
  Get,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { UserRole } from '../../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../../auth/roles.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { SettingsController } from '../../settings/settings.controller';
import { SettingsService } from '../../settings/settings.service';
import { SettingsAiService } from '../../settings/settings-ai.service';
import { SettingsCommsService } from '../../settings/settings-comms.service';
import { HttpExceptionFilter } from '../filters/http-exception.filter';
import { ResponseInterceptor } from './response.interceptor';
import { LoggingInterceptor } from './logging.interceptor';

@Controller('response-primitives')
class PrimitiveResponseController {
  @Get('string')
  string(): string {
    return '0001';
  }

  @Get('number')
  number(): number {
    return 42;
  }

  @Get('true')
  true(): boolean {
    return true;
  }

  @Get('false')
  false(): boolean {
    return false;
  }

  @Get('zero')
  zero(): number {
    return 0;
  }

  @Get('empty')
  empty(): string {
    return '';
  }

  @Get('null')
  null(): null {
    return null;
  }

  @Get('array')
  array() {
    return ['0001', 42, true, false, 0, '', null];
  }

  @Get('items')
  items() {
    return { items: ['0001'], page: 1 };
  }

  @Get('object')
  object() {
    return { admissionNumber: '0001' };
  }

  @Get('envelope')
  envelope() {
    return { success: true, data: '0001', meta: { total: 8 } };
  }

  @Get('error')
  error(): never {
    throw new Error('primitive-fixture-failure');
  }
}

const TENANT_ID = '5e1f0001-0000-4000-8000-000000000001';
const SCHOOL_ID = '5e1f0001-0000-4000-8000-000000000002';
const ACTOR_ID = '5e1f0001-0000-4000-8000-000000000003';

// INV-CONTRACT-045: actual Nest HTTP, global envelope and catch-all filter.
// Only authentication/role admission and database effects are doubled; this is
// not a provider, live-database, authorization or release-activation proof.
describe('SEC-050 primitive responses through the global HTTP envelope', () => {
  let app: INestApplication;
  let server: Server;
  const findUnique = jest.fn().mockResolvedValue(null);
  const queryRaw = jest.fn().mockResolvedValue([{ current_number: 1 }]);
  let tenantWide = true;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [PrimitiveResponseController, SettingsController],
      providers: [
        SettingsService,
        SettingsAiService,
        { provide: SettingsCommsService, useValue: {} },
        {
          provide: PrismaService,
          useValue: {
            admission_number_settings: { findUnique },
            $queryRaw: queryRaw,
          },
        },
        { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
        { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          const req = context.switchToHttp().getRequest<RoleScopedRequest>();
          req.user = { sub: ACTOR_ID, userId: ACTOR_ID, tenant_id: TENANT_ID };
          req.authorizedRoles = [UserRole.ADMIN];
          req.organizationScope = {
            tenantWide,
            organizationIds: tenantWide ? [] : [SCHOOL_ID],
          };
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    await app.init();
    server = app.getHttpServer();
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => {
    tenantWide = true;
    jest.clearAllMocks();
  });

  it.each([
    ['string', '0001'],
    ['number', 42],
    ['true', true],
    ['false', false],
    ['zero', 0],
    ['empty', ''],
    ['null', null],
  ])(
    '%s returns HTTP 200 and preserves its exact value',
    async (path, value) => {
      const response = await request(server).get(
        `/api/v1/response-primitives/${path}`,
      );
      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        success: true,
        data: value,
        meta: { timestamp: expect.any(String) },
      });
    },
  );

  it('the real admission-number route envelopes the real service string for a tenant-root ADMIN fixture', async () => {
    const response = await request(server).get(
      '/api/v1/settings/admission-numbers/next',
    );
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: '0001',
      meta: { timestamp: expect.any(String) },
    });
    expect(findUnique).toHaveBeenCalledWith({
      where: { tenant_id: TENANT_ID },
    });
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expect(response.headers['cache-control']).toContain('no-store');
  });

  it('a school-scoped ADMIN cannot allocate the tenant-wide counter or reach its service', async () => {
    tenantWide = false;
    const response = await request(server).get(
      '/api/v1/settings/admission-numbers/next',
    );
    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({ success: false, data: null });
    expect(findUnique).not.toHaveBeenCalled();
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it('arrays keep count without inventing total', async () => {
    const response = await request(server).get(
      '/api/v1/response-primitives/array',
    );
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: ['0001', 42, true, false, 0, '', null],
      meta: { timestamp: expect.any(String), count: 7 },
    });
  });

  it.each([
    ['items', { items: ['0001'], page: 1 }],
    ['object', { admissionNumber: '0001' }],
  ])('%s objects retain their contract', async (path, value) => {
    const response = await request(server).get(
      `/api/v1/response-primitives/${path}`,
    );
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: value,
      meta: { timestamp: expect.any(String) },
    });
  });

  it('already enveloped objects are not double wrapped', async () => {
    const response = await request(server).get(
      '/api/v1/response-primitives/envelope',
    );
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: '0001',
      meta: { total: 8 },
    });
  });

  it('the real global filter still formats unexpected errors as HTTP 500', async () => {
    const response = await request(server).get(
      '/api/v1/response-primitives/error',
    );
    expect(response.status).toBe(500);
    expect(response.body).toMatchObject({
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred. Please try again later.',
      },
    });
    expect(response.text).not.toContain('primitive-fixture-failure');
  });
});
