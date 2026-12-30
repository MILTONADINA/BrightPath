import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  SECURITY_SCHOOL,
  SECURITY_TENANT,
  securityRouteAuthentication,
  securityRoutePrisma,
} from '../common/testing/security-route-principal.spec-helper';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';

/** Real route/role/scope guards, synthetic authentication, no database effects. */
describe('R3-admin-01 tenant-wide admission counter authority', () => {
  let app: INestApplication;
  let server: Server;
  const prisma = securityRoutePrisma();
  const getNextAdmissionNumber = jest.fn().mockResolvedValue('0001');

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [SettingsController],
      providers: [
        { provide: SettingsService, useValue: { getNextAdmissionNumber } },
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(securityRouteAuthentication)
      .compile();
    app = module.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    await app.init();
    server = app.getHttpServer();
  });

  beforeEach(() => jest.clearAllMocks());
  afterAll(async () => app?.close());

  it.each(['admin', 'principal', 'school_admin'])(
    'refuses a school-scoped %s before allocating a tenant-wide number',
    async (role) => {
      prisma.user_roles.findMany.mockResolvedValue([
        {
          role,
          tenant_id: SECURITY_TENANT,
          organization_id: SECURITY_SCHOOL,
        },
      ]);
      await request(server)
        .get('/api/v1/settings/admission-numbers/next')
        .expect(403);
      expect(prisma.user_roles.findMany).toHaveBeenCalledTimes(1);
      expect(getNextAdmissionNumber).not.toHaveBeenCalled();
    },
  );

  it('preserves allocation for a tenant-root administrator', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', tenant_id: SECURITY_TENANT, organization_id: null },
    ]);
    const response = await request(server)
      .get('/api/v1/settings/admission-numbers/next')
      .expect(200);
    expect(response.text).toBe('0001');
    expect(getNextAdmissionNumber).toHaveBeenCalledTimes(1);
    expect(getNextAdmissionNumber).toHaveBeenCalledWith(SECURITY_TENANT);
  });
});
