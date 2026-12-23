import request from 'supertest';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { AppVersionController } from '../../app-version/app-version.controller';
import { VersionCheckResponseDto } from '../../app-version/app-version-response.dto';
import { AuthController } from '../../auth/auth.controller';
import * as authority from '../../auth/current-user-authority.helper';
import { CurrentUserRolesResponseDto } from '../../auth/dto/current-user-roles-response.dto';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { SecurityService } from '../../security/security.service';
import { HttpExceptionFilter } from '../filters/http-exception.filter';
import { ResponseInterceptor } from '../interceptors/response.interceptor';
import { BrightPathValidationPipe } from './brightpath-validation.pipe';
import { RESPONSE_DTO_KEY } from './response-projection';

/**
 * Feature 53 FR-006 / US-53.2 on REAL routes: each opted-in operation returns
 * exactly its response DTO even when its service hands back more.
 */
describe('FR-006 projected routes return only their response DTO', () => {
  let app: INestApplication;
  const AUTHORITY_VERSION = `v1:${'a'.repeat(64)}`;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AuthController, AppVersionController],
      providers: [
        { provide: PrismaService, useValue: {} },
        { provide: SecurityService, useValue: {} },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, fallback?: unknown) => {
              if (key.endsWith('_CURRENT')) return '2.0.0';
              if (key.endsWith('_MINIMUM')) return '1.5.0';
              // Explicit synthetic listing: none is compiled in (INV-TRUTH-247).
              return key.startsWith('APP_STORE_URL_')
                ? 'https://store.example.test/app'
                : fallback;
            }),
          },
        },
        { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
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
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });

  afterAll(async () => app.close());

  it('BP-BLUEPRINT-0387-001 FR-006 binds the DTO on each opted-in route', () => {
    expect(
      Reflect.getMetadata(
        RESPONSE_DTO_KEY,
        AuthController.prototype.getCurrentUserRoles,
      ),
    ).toBe(CurrentUserRolesResponseDto);
    expect(
      Reflect.getMetadata(
        RESPONSE_DTO_KEY,
        AppVersionController.prototype.versionCheck,
      ),
    ).toBe(VersionCheckResponseDto);
  });

  it('BP-BLUEPRINT-0387-001 FR-006 GET /auth/roles drops a column the service returned beyond its DTO', async () => {
    jest.spyOn(authority, 'readCurrentUserAuthority').mockResolvedValue({
      roles: ['admin'],
      authorityVersion: AUTHORITY_VERSION,
      internal_debug: 'LEAK-CANARY',
    } as never);
    const res = await request(app.getHttpServer())
      .get('/auth/roles')
      .expect(200);
    expect(res.body.data).toEqual({
      roles: ['admin'],
      authorityVersion: AUTHORITY_VERSION,
    });
    expect(JSON.stringify(res.body)).not.toContain('LEAK-CANARY');
  });

  it('BP-BLUEPRINT-0387-001 FR-006 GET /app/version-check still returns every documented member', async () => {
    const res = await request(app.getHttpServer())
      .get('/app/version-check')
      .query({ platform: 'android', currentVersion: '1.0.0' })
      .expect(200);
    expect(Object.keys(res.body.data).sort()).toEqual([
      'currentVersion',
      'isForceUpdate',
      'minimumVersion',
      'updateUrl',
    ]);
    expect(res.body.data.isForceUpdate).toBe(true);
  });
});
