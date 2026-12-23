import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestSnapshotReads } from '../auth/request-snapshot-prisma.spec-helper';
import {
  ACTOR,
  FOREIGN_SCHOOL,
  FOREIGN_TENANT,
  MISSING,
  SCHOOL,
  SIBLING_SCHOOL,
  TENANT,
  authenticate,
  refusal,
  table,
} from '../auth/school-existence-opacity.spec-helper';
import { matches, type Row } from '../common/testing/in-memory-where';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { AssetCategoriesService } from './asset-categories.service';
import { AssetCustodyController } from './asset-custody.controller';
import { AssetCustodyService } from './asset-custody.service';
import { AssetOwnershipController } from './asset-ownership.controller';
import { AssetOwnershipService } from './asset-ownership.service';

/**
 * INV-TENANCY-100 over the real routes: RolesGuard, controllers, validation,
 * services, helpers and WHERE evaluation are real; authentication is synthetic
 * and persistence is in memory. A tenant-A administrator names a tenant-B
 * school: the answer is the unknown-id answer and nothing is written.
 */
const GROUP = 'a0000000-0000-4000-8000-000000000050';
const ASSET = 'b0000000-0000-4000-8000-000000000001';
const REQUEST = 'b0000000-0000-4000-8000-000000000002';
const OTHER_ADMIN = 'c0000000-0000-4000-8000-000000000002';

/** An append/update table that evaluates the WHERE the code sends. */
function store(rows: Row[]) {
  const find = (where: Row) => rows.filter((row) => matches(row, where));
  return {
    rows,
    findFirst: jest.fn(async ({ where }: { where: Row }) => {
      return find(where)[0] ?? null;
    }),
    create: jest.fn(async ({ data }: { data: Row }) => {
      const row = { id: `row-${rows.length + 1}`, ...data };
      rows.push(row);
      return row;
    }),
    updateMany: jest.fn(async (args: { where: Row; data: Row }) => {
      const hit = find(args.where);
      hit.forEach((row) => Object.assign(row, args.data));
      return { count: hit.length };
    }),
  };
}

function world(actorSchool: string | null) {
  const school = (id: string, tenant_id: string, type = 'school') => ({
    id,
    tenant_id,
    type,
    is_active: true,
  });
  const snapshot = requestSnapshotReads({
    tenantId: TENANT,
    roles: [
      { role: 'admin', tenant_id: TENANT, organization_id: actorSchool },
    ],
  });
  const db = {
    ...snapshot,
    organizations: table([
      school(SCHOOL, TENANT),
      school(SIBLING_SCHOOL, TENANT),
      school(GROUP, TENANT, 'group'),
      school(FOREIGN_SCHOOL, FOREIGN_TENANT),
    ]),
    schools: table([]),
    assets: store([
      {
        id: ASSET,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        legal_owner_organization_id: SCHOOL,
        custody_version: 1,
      },
    ]),
    asset_custody_handovers: store([]),
    asset_custody_events: store([]),
    asset_ownership_requests: store([]),
    asset_ownership_transactions: store([]),
    audit_logs: store([]),
    // The open-ownership-request probe is raw SQL; every other raw read is the
    // authorization snapshot's.
    $queryRaw: jest.fn((...args: unknown[]) =>
      JSON.stringify(args).includes('asset_ownership_requests')
        ? Promise.resolve([])
        : snapshot.$queryRaw(),
    ),
    $transaction: async (fn: (tx: unknown) => unknown): Promise<unknown> =>
      fn(db),
  };
  return db;
}

async function boot(db: ReturnType<typeof world>): Promise<INestApplication> {
  const module = await Test.createTestingModule({
    controllers: [AssetCustodyController, AssetOwnershipController],
    providers: [
      AssetCategoriesService,
      AssetCustodyService,
      AssetOwnershipService,
      { provide: PrismaService, useValue: db },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue(authenticate)
    .compile();
  const app = module.createNestApplication({ logger: false });
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  return app;
}

describe('INV-TENANCY-100 asset routes look up a named school in the tenant', () => {
  let app: INestApplication;
  let db: ReturnType<typeof world>;

  const start = async (actorSchool: string | null = null) => {
    db = world(actorSchool);
    app = await boot(db);
  };
  afterEach(async () => app.close());

  const handover = (destinationOrganizationId: string) =>
    request(app.getHttpServer()).post('/assets/custody-handovers').send({
      intent_id: '60000000-0000-4000-8000-000000000001',
      assetId: ASSET,
      baseCustodyVersion: 1,
      sourceOrganizationId: SCHOOL,
      destinationOrganizationId,
    });
  const custodyUntouched = () => {
    expect(db.assets.rows[0]).toMatchObject({
      organization_id: SCHOOL,
      custody_version: 1,
    });
    expect(db.asset_custody_handovers.rows).toEqual([]);
    expect(db.asset_custody_events.rows).toEqual([]);
    expect(db.audit_logs.rows).toEqual([]);
  };

  it.each([
    ['tenant-wide', null],
    ['school-bound', SCHOOL],
  ])(
    'custody handover by a %s admin refuses a foreign destination like an unknown one',
    async (_label, actorSchool) => {
      await start(actorSchool);
      const foreign = await handover(FOREIGN_SCHOOL);
      expect(foreign.status).toBe(404);
      expect(refusal(foreign)).toEqual(refusal(await handover(MISSING)));
      custodyUntouched();
    },
  );

  it('custody handover refuses a group root as a destination', async () => {
    await start();
    expect((await handover(GROUP)).status).toBe(404);
    custodyUntouched();
  });

  it('custody handover refuses a sibling school outside the caller rows like an unknown id', async () => {
    await start(SCHOOL);
    const sibling = await handover(SIBLING_SCHOOL);
    expect(sibling.status).toBe(404);
    expect(refusal(sibling)).toEqual(refusal(await handover(MISSING)));
    custodyUntouched();
  });

  it('custody handover to a sibling school still moves the asset for a tenant-wide admin', async () => {
    await start();
    expect((await handover(SIBLING_SCHOOL)).status).toBe(201);
    expect(db.assets.rows[0].organization_id).toBe(SIBLING_SCHOOL);
  });

  const requestOwner = (toOrganizationId: string) =>
    request(app.getHttpServer()).post('/assets/ownership-transfers').send({
      intent_id: '60000000-0000-4000-8000-000000000002',
      assetId: ASSET,
      toOrganizationId,
    });

  it.each([
    ['a foreign school', FOREIGN_SCHOOL],
    ['a group root', GROUP],
  ])(
    'ownership request refuses %s like an unknown id',
    async (_label, target) => {
      await start();
      const named = await requestOwner(target);
      expect(named.status).toBe(404);
      expect(refusal(named)).toEqual(refusal(await requestOwner(MISSING)));
      expect(db.asset_ownership_requests.rows).toEqual([]);
    },
  );

  it('ownership request to a sibling school is recorded', async () => {
    await start(SCHOOL);
    expect((await requestOwner(SIBLING_SCHOOL)).status).toBe(201);
    expect(db.asset_ownership_requests.rows).toHaveLength(1);
  });

  // A request stored before this rule (or by any other writer) names its owner.
  const approveStored = async (to_organization_id: string) => {
    await start();
    db.asset_ownership_requests.rows.push({
      id: REQUEST,
      tenant_id: TENANT,
      asset_id: ASSET,
      from_organization_id: SCHOOL,
      to_organization_id,
      requested_by: OTHER_ADMIN,
    });
    expect(OTHER_ADMIN).not.toBe(ACTOR);
    return request(app.getHttpServer())
      .post(`/assets/ownership-transfers/${REQUEST}/approval`)
      .send({ intent_id: '60000000-0000-4000-8000-000000000003' });
  };

  it('ownership approval refuses a stored foreign owner like a stored unknown one', async () => {
    const foreign = await approveStored(FOREIGN_SCHOOL);
    expect(foreign.status).toBe(404);
    expect(db.assets.rows[0].legal_owner_organization_id).toBe(SCHOOL);
    expect(db.asset_ownership_transactions.rows).toEqual([]);
    expect(db.audit_logs.rows).toEqual([]);
    await app.close();
    expect(refusal(foreign)).toEqual(refusal(await approveStored(MISSING)));
  });

  it('ownership approval of a sibling-school owner is applied', async () => {
    expect((await approveStored(SIBLING_SCHOOL)).status).toBe(201);
    expect(db.assets.rows[0].legal_owner_organization_id).toBe(SIBLING_SCHOOL);
  });
});
