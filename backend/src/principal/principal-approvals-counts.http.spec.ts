import 'reflect-metadata';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { LoggingInterceptor } from '../common/interceptors/logging.interceptor';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { PrismaService } from '../prisma/prisma.service';
import { PrincipalController } from './principal.controller';
import { PrincipalService } from './principal.service';
import { PrincipalApprovalsService } from './principal-approvals.service';
import { PrincipalHodService } from './principal-hod.service';

// DLP-3a over actual Nest HTTP: the real controller, service, response
// projection, envelope and filter. Only authentication, role admission and the
// database are doubled. No grant source is bound, as in the shipped module.
describe('AC5 the unavailable figures reach the wire as null', () => {
  let app: INestApplication;
  let server: Server;
  let tenantWide = false;
  let schools = [{ organization_id: 'school-a' }];
  const prisma = {
    profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }) },
    user_roles: {
      findFirst: jest.fn(() =>
        Promise.resolve(tenantWide ? { id: 'role-1' } : null),
      ),
      findMany: jest.fn(() => Promise.resolve(schools)),
    },
    assessments: { count: jest.fn().mockResolvedValue(0) },
    leave_requests: { count: jest.fn().mockResolvedValue(4) },
    $queryRaw: jest.fn().mockResolvedValue([{ count: 5 }]),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [PrincipalController],
      providers: [
        PrincipalApprovalsService,
        { provide: PrismaService, useValue: prisma },
        PrincipalService,
        { provide: PrincipalHodService, useValue: {} },
        { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
        { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          const req = context.switchToHttp().getRequest<RoleScopedRequest>();
          req.user = { sub: 'u1', userId: 'u1', tenant_id: 't1' };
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

  const get = () => request(server).get('/api/v1/principal/approvals/counts');

  it('answers 200 with both nulls present, and a counted zero stays zero', async () => {
    tenantWide = false;
    const response = await get();
    expect(response.status).toBe(200);
    expect(response.body.data).toStrictEqual({
      assessments: 0,
      expenses: null,
      leaveRequests: null,
    });
    expect(response.text).toContain('"expenses":null');
    expect(response.text).toContain('"leaveRequests":null');
  });

  it('answers a tenant-wide caller with the counted expenses', async () => {
    tenantWide = true;
    const response = await get();
    expect(response.status).toBe(200);
    expect(response.body.data).toStrictEqual({
      assessments: 0,
      expenses: 5,
      leaveRequests: null,
    });
  });

  it('projects the answer onto exactly the declared fields', async () => {
    tenantWide = false;
    const service = app.get(PrincipalApprovalsService);
    const extra = {
      assessments: 1,
      expenses: 2,
      leaveRequests: 3,
      undeclared: 'must-not-leave',
    };
    const spy = jest
      .spyOn(service, 'countsForUser')
      .mockResolvedValueOnce(extra);
    const response = await get();
    spy.mockRestore();
    expect(response.body.data).toStrictEqual({
      assessments: 1,
      expenses: 2,
      leaveRequests: 3,
    });
  });

  const getExpenses = () =>
    request(server).get('/api/v1/principal/approvals/expenses/count');

  it('DLP-3b refuses the single expense count to a school-scoped caller without reading it', async () => {
    tenantWide = false;
    prisma.$queryRaw.mockClear();
    const response = await getExpenses();
    expect(response.status).toBe(403);
    expect(response.text).toContain('"code":"AUTH.CAPABILITY.DENIED"');
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('DLP-3b refuses the single expense count to a caller with no approval scope', async () => {
    tenantWide = false;
    schools = [];
    prisma.$queryRaw.mockClear();
    const response = await getExpenses();
    schools = [{ organization_id: 'school-a' }];
    expect(response.status).toBe(403);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('DLP-3b answers the single expense count to a tenant-wide caller', async () => {
    tenantWide = true;
    const response = await getExpenses();
    expect(response.status).toBe(200);
    expect(response.body.data).toStrictEqual({ count: 5 });
  });
});
