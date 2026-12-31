/**
 * Feature 52 FR-022 to FR-024 through the real routes: the real RolesGuard and
 * PlatformOperatorGrantGuard over the platform authority world. Only
 * SupabaseGuard is stubbed, to say who is signed in.
 */
import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import {
  CALLER,
  OTHER_TENANT,
  REFUSED_CALLERS,
  SCHOOL_TENANT,
  platformAuthorityWorld,
  type CallerName,
} from '../../auth/platform-operator-authority.world.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../../prisma/prisma.service';
import { PlatformCustomReportsController } from './platform-custom-reports.controller';
import { PlatformCustomReportsService } from './platform-custom-reports.service';

const INTENT = '7b0d2a52-7a39-4f2b-9a57-1c2a3d4e5f60';
const URL = '/platform/custom-reports';
const DEFINITION = {
  tenant_id: SCHOOL_TENANT,
  name: 'Invoices due',
  data_source: 'subscription_invoices',
  columns: ['invoice_number', 'total_amount', 'due_date'],
  intent_id: INTENT,
};

interface Stored {
  id: string;
  intent_id: string;
  columns: { column_name: string; position: number }[];
  [key: string]: unknown;
}

const invoice = (n: number, tenant: string) => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  tenant_id: tenant,
  invoice_number: `INV-${n}`,
  total_amount: { toFixed: () => `${n}00.00` },
  due_date: new Date('2026-05-01T00:00:00.000Z'),
});

function fakes() {
  const stored: Stored[] = [];
  const invoices = [
    invoice(1, SCHOOL_TENANT),
    invoice(2, OTHER_TENANT),
    invoice(3, SCHOOL_TENANT),
  ];
  return {
    stored,
    platform_custom_reports: {
      findMany: jest.fn(() => Promise.resolve([...stored])),
      findUnique: jest.fn(
        ({ where }: { where: { id?: string; intent_id?: string } }) =>
          Promise.resolve(
            stored.find((r) =>
              where.id ? r.id === where.id : r.intent_id === where.intent_id,
            ) ?? null,
          ),
      ),
      create: jest.fn(
        ({
          data,
        }: {
          data: Record<string, unknown> & { columns: unknown };
        }) => {
          const { columns, ...rest } = data;
          const row = {
            ...rest,
            id: '33333333-3333-4333-8333-333333333333',
            created_at: new Date('2026-04-01T00:00:00.000Z'),
            columns: (columns as { create: Stored['columns'] }).create,
          } as unknown as Stored;
          stored.push(row);
          return Promise.resolve(row);
        },
      ),
    },
    subscription_invoices: {
      findMany: jest.fn(
        (args: {
          where: { tenant_id: string; id?: { gt: string } };
          take: number;
        }) =>
          Promise.resolve(
            invoices
              .filter((i) => i.tenant_id === args.where.tenant_id)
              .filter((i) => !args.where.id || i.id > args.where.id.gt)
              .slice(0, args.take),
          ),
      ),
    },
  };
}

describe('feature 52 platform custom reports', () => {
  let app: INestApplication<App>;
  let db: ReturnType<typeof fakes>;

  beforeEach(async () => {
    db = fakes();
    const world = platformAuthorityWorld();
    const tenants = {
      ...world.tenants,
      findUnique: ({ where }: { where: { id: string } }) =>
        Promise.resolve(
          [SCHOOL_TENANT, OTHER_TENANT].includes(where.id)
            ? { id: where.id, status: 'active', is_active: true }
            : null,
        ),
    };
    Object.assign(world.prisma, {
      platform_custom_reports: db.platform_custom_reports,
      subscription_invoices: db.subscription_invoices,
      tenants,
    });
    const module = await Test.createTestingModule({
      controllers: [PlatformCustomReportsController],
      providers: [
        PlatformCustomReportsService,
        { provide: PrismaService, useValue: world.prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest<{
            headers: Record<string, string>;
            user?: object;
          }>();
          const sub = CALLER[req.headers['x-caller'] as CallerName];
          req.user = { sub, userId: sub, sessionId: 'session' };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  const post = (path: string, caller: CallerName = 'live') =>
    request(app.getHttpServer()).post(path).set('x-caller', caller);

  it('FR-023 refuses every caller without a live stored grant on all three routes', async () => {
    for (const caller of REFUSED_CALLERS) {
      await request(app.getHttpServer())
        .get(URL)
        .set('x-caller', caller)
        .expect(403);
      await post(URL, caller).send(DEFINITION).expect(403);
      await post(`${URL}/${INTENT}/run`, caller).expect(403);
    }
    expect(db.stored).toHaveLength(0);
    expect(db.subscription_invoices.findMany).not.toHaveBeenCalled();
  });

  it('FR-022 and FR-023: the grant holder creates, lists and replays one definition', async () => {
    const created = await post(URL).send(DEFINITION).expect(201);
    expect(created.body).toMatchObject({
      tenant_id: SCHOOL_TENANT,
      columns: DEFINITION.columns,
    });
    expect(db.stored[0]?.['created_by']).toBe(CALLER.live);
    const listed = await request(app.getHttpServer())
      .get(URL)
      .set('x-caller', 'live')
      .expect(200);
    expect(listed.body).toMatchObject({
      items: [{ name: 'Invoices due' }],
      next_cursor: null,
    });
    await post(URL).send(DEFINITION).expect(201);
    await post(URL)
      .send({ ...DEFINITION, name: 'Other' })
      .expect(409);
    expect(db.stored).toHaveLength(1);
  });

  it('FR-022 refuses school content, unknown columns and an unknown school', async () => {
    await post(URL)
      .send({ ...DEFINITION, data_source: 'students', columns: ['id'] })
      .expect(400);
    await post(URL)
      .send({ ...DEFINITION, columns: ['tenant_id'] })
      .expect(400);
    await post(URL)
      .send({ ...DEFINITION, columns: [] })
      .expect(400);
    await post(URL)
      .send({ ...DEFINITION, tenant_id: INTENT })
      .expect(404);
    expect(db.stored).toHaveLength(0);
  });

  it('FR-024 runs one school only, defined columns only, paged by keyset', async () => {
    const created = await post(URL).send(DEFINITION).expect(201);
    const { id } = created.body as { id: string };
    const first = await post(`${URL}/${id}/run?limit=1`).expect(200);
    expect(first.body).toEqual({
      columns: DEFINITION.columns,
      rows: [
        {
          invoice_number: 'INV-1',
          total_amount: '100.00',
          due_date: '2026-05-01',
        },
      ],
      next_cursor: invoice(1, SCHOOL_TENANT).id,
    });
    const second = await post(
      `${URL}/${id}/run?limit=1&cursor=${invoice(1, SCHOOL_TENANT).id}`,
    ).expect(200);
    expect(second.body).toMatchObject({
      rows: [{ invoice_number: 'INV-3' }],
      next_cursor: null,
    });
    await post(`${URL}/${id}/run?limit=101`).expect(400);
    await post(`${URL}/${INTENT}/run`).expect(404);
  });
});
