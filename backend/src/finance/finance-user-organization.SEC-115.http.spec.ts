import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { asPrisma } from '../common/testing/in-memory-where';
import {
  authenticate,
  opacityWorld,
  table,
  TENANT,
  FOREIGN_TENANT,
  SCHOOL,
  SIBLING_SCHOOL,
  LOCAL,
  SIBLING,
  FOREIGN,
  MISSING,
  ACTOR,
} from '../auth/school-existence-opacity.spec-helper';
import { FinanceDashboardController } from './finance-dashboard.controller';
import { FinanceDashboardService } from './finance-dashboard.service';
import { InvoicesService } from './invoices.service';
import { PaymentsService } from './payments.service';

// Synthetic authentication only: the real RolesGuard derives route scope,
// the controller forwards it, and the real service's WHERE selects the rows.
describe('SEC-115 finance profile organization read (HTTP)', () => {
  let app: INestApplication;
  const world = opacityWorld('admin');
  const db = {
    ...world,
    profiles: {
      ...world.profiles,
      ...table([
        {
          id: LOCAL,
          tenant_id: TENANT,
          school_id: SCHOOL,
          organization_id: SCHOOL,
        },
        {
          id: SIBLING,
          tenant_id: TENANT,
          school_id: SIBLING_SCHOOL,
          organization_id: SIBLING_SCHOOL,
        },
        {
          id: FOREIGN,
          tenant_id: FOREIGN_TENANT,
          school_id: SCHOOL,
          organization_id: SCHOOL,
        },
        {
          id: MISSING,
          tenant_id: TENANT,
          school_id: SIBLING_SCHOOL,
          organization_id: SCHOOL,
        },
        {
          id: 'd0000000-0000-4000-8000-000000000004',
          tenant_id: TENANT,
          school_id: SCHOOL,
          organization_id: null,
        },
        {
          id: 'd0000000-0000-4000-8000-000000000005',
          tenant_id: TENANT,
          school_id: SCHOOL,
          organization_id: SIBLING_SCHOOL,
        },
      ]),
    },
  };
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [FinanceDashboardController],
      providers: [
        { provide: PrismaService, useValue: db },
        {
          provide: FinanceDashboardService,
          useValue: new FinanceDashboardService(asPrisma(db)),
        },
        { provide: InvoicesService, useValue: {} },
        { provide: PaymentsService, useValue: {} },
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
    db.user_roles.findMany.mockResolvedValue([
      { role: 'admin', tenant_id: TENANT, organization_id: SCHOOL },
    ]);
  });
  const read = (id: string) =>
    request(app.getHttpServer()).get(`/finance/users/${id}/organization`);

  it('SEC-115 school-A admin cannot read a same-tenant school-B profile', async () => {
    const response = await read(SIBLING);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ organizationId: null });
  });
  it('preserves own-school reads and hides foreign or mismatched-school profiles', async () => {
    expect((await read(LOCAL)).body).toEqual({ organizationId: SCHOOL });
    for (const id of [
      FOREIGN,
      MISSING,
      'd0000000-0000-4000-8000-000000000005',
      'd0000000-0000-4000-8000-000000000099',
    ]) {
      expect((await read(id)).body).toEqual({ organizationId: null });
    }
  });
  it('preserves legacy-only own-school profiles', async () => {
    const response = await read('d0000000-0000-4000-8000-000000000004');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ organizationId: SCHOOL });
  });
  it('missing service scope matches no profile', async () => {
    const service = new FinanceDashboardService(asPrisma(db));
    expect(await service.getUserOrganization(ACTOR, LOCAL)).toEqual({
      organizationId: null,
    });
  });
  it('preserves explicitly tenant-wide admin reads', async () => {
    db.user_roles.findMany.mockResolvedValue([
      { role: 'admin', tenant_id: TENANT, organization_id: null },
    ]);
    expect((await read(SIBLING)).body).toEqual({
      organizationId: SIBLING_SCHOOL,
    });
  });
  it('an unrelated tenant-wide student row cannot donate authority', async () => {
    db.user_roles.findMany.mockResolvedValue([
      { role: 'admin', tenant_id: TENANT, organization_id: SCHOOL },
      { role: 'student', tenant_id: TENANT, organization_id: null },
    ]);
    expect((await read(SIBLING)).body).toEqual({ organizationId: null });
  });
});
