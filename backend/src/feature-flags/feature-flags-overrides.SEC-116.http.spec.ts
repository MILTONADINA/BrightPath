import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  authenticate,
  opacityWorld,
  TENANT,
  SCHOOL,
} from '../auth/school-existence-opacity.spec-helper';
import { FeatureFlagsController } from './feature-flags.controller';
import { FeatureFlagsService } from './feature-flags.service';
import { OrganizationFeatureFlagsController } from '../organization/organization-feature-flags.controller';
import { OrganizationFeatureFlagsService } from '../organization/organization-feature-flags.service';

// Authentication is synthetic. RolesGuard and tenant-root guards are real;
// effect doubles let refusals prove that neither write nor delete was reached.
describe('SEC-116 tenant-wide feature flag effects (HTTP)', () => {
  let app: INestApplication;
  const db = opacityWorld('admin');
  const effects = {
    setTenantOverride: jest.fn().mockResolvedValue({ success: true }),
    removeOverride: jest.fn().mockResolvedValue({ success: true }),
    createTenantFlag: jest.fn().mockResolvedValue({ success: true }),
    setOverrideByKey: jest.fn().mockResolvedValue({ success: true }),
    setOverrideById: jest.fn().mockResolvedValue({ success: true }),
  };
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [FeatureFlagsController, OrganizationFeatureFlagsController],
      providers: [
        { provide: PrismaService, useValue: db },
        { provide: FeatureFlagsService, useValue: effects },
        { provide: OrganizationFeatureFlagsService, useValue: effects },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(authenticate)
      .compile();
    app = module.createNestApplication({ logger: false });
    await app.init();
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.clearAllMocks();
    db.user_roles.findMany.mockResolvedValue([
      { role: 'admin', tenant_id: TENANT, organization_id: SCHOOL },
    ]);
  });
  const routes = [
    [
      'post',
      '/feature-flags/flag-1/override',
      { enabled: true },
      'setTenantOverride',
      201,
    ],
    ['delete', '/feature-flags/flag-1/override', {}, 'removeOverride', 200],
    [
      'post',
      '/organization/feature-flags',
      { feature_key: 'flag-1', is_enabled: true },
      'createTenantFlag',
      201,
    ],
    [
      'patch',
      '/organization/feature-flags/flag-1',
      { isEnabled: true },
      'setOverrideByKey',
      200,
    ],
    [
      'patch',
      '/organization/feature-flags/00000000-0000-4000-8000-000000000001/toggle',
      { isEnabled: true },
      'setOverrideById',
      200,
    ],
  ] as const;

  it.each(routes)(
    'SEC-116 school-scoped admin cannot %s %s',
    async (method, path, body) => {
      const response = await request(app.getHttpServer())
        [method](path)
        .send(body);
      expect(response.status).toBe(403);
      for (const effect of Object.values(effects))
        expect(effect).not.toHaveBeenCalled();
    },
  );
  it.each(routes)(
    'tenant-root admin may %s %s',
    async (method, path, body, effect, status) => {
      db.user_roles.findMany.mockResolvedValue([
        { role: 'admin', tenant_id: TENANT, organization_id: null },
      ]);
      const response = await request(app.getHttpServer())
        [method](path)
        .send(body);
      expect(response.status).toBe(status);
      expect(effects[effect]).toHaveBeenCalledTimes(1);
    },
  );
  it('a tenant-wide student grant cannot broaden the school admin capability', async () => {
    db.user_roles.findMany.mockResolvedValue([
      { role: 'admin', tenant_id: TENANT, organization_id: SCHOOL },
      { role: 'student', tenant_id: TENANT, organization_id: null },
    ]);
    const response = await request(app.getHttpServer())
      .post('/feature-flags/flag-1/override')
      .send({ enabled: true });
    expect(response.status).toBe(403);
    expect(effects.setTenantOverride).not.toHaveBeenCalled();
  });
});
