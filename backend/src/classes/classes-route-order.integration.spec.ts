/**
 * Route-resolution regression test for the classes module (audit R3).
 *
 * GET /classes/sections and /classes/grade-levels are LITERAL routes that must
 * resolve to ClassesGradeLevelsController — NOT be captured by
 * ClassesController's @Get(':id') (ParseUUIDPipe), which would reject
 * "sections" as a non-UUID with HTTP 400 (silently emptying the attendance /
 * QuickActions / GradePublishing class dropdowns).
 *
 * In NestJS this is governed by controller registration ORDER in the module
 * (Express matches first-registered-first). This spec imports the REAL
 * ClassesModule, so if anyone reorders the controllers array, it fails — the
 * empirical guard the unit tests can't provide (they test handlers in
 * isolation, never the router).
 */
import { Test, TestingModule } from '@nestjs/testing';
import {
  INestApplication,
  ExecutionContext,
  Global,
  Module,
} from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import request = require('supertest');
import { ClassesModule } from './classes.module';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';

const prisma = {
  profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }) },
  class_sections: {
    findMany: jest.fn().mockResolvedValue([{ id: 'cs-1', name: 'Form 1A' }]),
  },
  grade_levels: {
    findMany: jest.fn().mockResolvedValue([{ id: 'gl-1', name: 'Form 1' }]),
  },
  classes: { findFirst: jest.fn().mockResolvedValue(null) },
};

// Global mock so ClassesModule's services (which rely on the real @Global
// PrismaModule) resolve PrismaService without a live DB connection.
@Global()
@Module({
  providers: [{ provide: PrismaService, useValue: prisma }],
  exports: [PrismaService],
})
class MockPrismaModule {}

const setUser = {
  canActivate: (ctx: ExecutionContext) => {
    const req = ctx.switchToHttp().getRequest();
    req.user = { sub: 'u1', tenant_id: 't1' };
    return true;
  },
};

describe('classes route resolution (literal routes vs :id)', () => {
  jest.setTimeout(60000);
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [MockPrismaModule, ClassesModule],
      providers: [
        { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(setUser)
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /classes/sections resolves to findAllSections (NOT the :id 400)', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/classes/sections')
      .expect(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toEqual([{ id: 'cs-1', name: 'Form 1A' }]);
    expect(prisma.class_sections.findMany).toHaveBeenCalled();
  });

  it('GET /classes/grade-levels resolves to the literal route (NOT the :id 400)', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/classes/grade-levels')
      .expect(200);
    expect(prisma.grade_levels.findMany).toHaveBeenCalled();
  });
});
