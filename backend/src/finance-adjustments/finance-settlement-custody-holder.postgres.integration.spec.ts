/**
 * SEC-119 persistence proof (INV-MONEY-371). Requires a disposable local
 * whole-migration-chain PostgreSQL database, never a hosted or shared stack.
 * No Prisma delegates, settlement writers or transaction boundaries are mocked.
 * Without SEC119_POSTGRES_URL only the admission case below registers; gate [17]
 * (scripts/run-r124-finance-postgres-regression.sh) runs the database cases.
 */
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { LegacySettlementDelegationService } from '../finance/legacy-settlement-delegation.service';
import {
  seedEffectFenceFixture,
  type EffectFenceFixture,
} from '../tenancy-lifecycle/testing/pg-effect-fence.fixture';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import { FinanceSettlementsService } from './finance-settlements.service';

let db: PrismaService;
let fixture: EffectFenceFixture;
let holderId: string;
let service: FinanceSettlementsService;
let legacy: LegacySettlementDelegationService;

type Route = 'canonical' | 'legacy-finance' | 'legacy-financial';
const routes: Route[] = ['canonical', 'legacy-finance', 'legacy-financial'];

function ownedDatabaseUrl(): string {
  const raw = process.env.SEC119_POSTGRES_URL;
  if (!raw)
    throw new Error(
      'SEC119_POSTGRES_URL is required: no ambient database fallback',
    );
  const url = new URL(raw);
  if (
    !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
    !/^bp_job_sec119_[a-z0-9_]+$/.test(url.pathname.slice(1)) ||
    process.env.DATABASE_URL !== raw
  ) {
    throw new Error(
      'SEC-119 requires an explicit owned loopback bp_job_sec119_* database',
    );
  }
  return raw;
}

function principal(): FinanceAdjustmentsPrincipal {
  return {
    tenantId: fixture.ids.tenant,
    organizationId: fixture.ids.school,
    actorId: fixture.ids.actor,
    operationId: 'finance.settlement.record_manual',
    authoritySnapshot: {
      tenantId: fixture.ids.tenant,
      principalId: fixture.ids.actor,
      tenantGeneration: 1n,
      principalGeneration: 1n,
    },
  };
}

function record(route: Route) {
  if (route === 'canonical') return service.record(principal(), fixture.body);
  const caller = {
    user: { sub: fixture.ids.actor, tenant_id: fixture.ids.tenant },
    authoritySnapshot: principal().authoritySnapshot,
  };
  const payment = {
    student_id: fixture.ids.student,
    amount: fixture.body.amount,
    payment_method: 'cash',
    payment_date: fixture.body.captured_on,
  };
  return route === 'legacy-finance'
    ? legacy.recordCreatePayment(caller, {
        ...payment,
        receipt_number: fixture.body.reference,
      })
    : legacy.recordFinancialPayment(caller, {
        ...payment,
        transaction_reference: fixture.body.reference,
      });
}

async function facts() {
  const where = { tenant_id: fixture.ids.tenant };
  return {
    ledger: await db.ledger_settlements.count({ where }),
    collection: await db.collection_settlements.count({ where }),
    audit: await db.audit_logs.count({
      where: { ...where, action: 'finance.settlement.recorded' },
    }),
  };
}

function restoreEnv(name: string, value: string | undefined): void {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

function registerAdmissionProof(): void {
  describe('SEC-119 PostgreSQL harness admission', () => {
    it('fails closed without its dedicated local database URL', () => {
      const prior = {
        SEC119_POSTGRES_URL: process.env.SEC119_POSTGRES_URL,
        DATABASE_URL: process.env.DATABASE_URL,
      };
      const owned = 'postgresql://proof@127.0.0.1:1/bp_job_sec119_admission';
      try {
        delete process.env.SEC119_POSTGRES_URL;
        expect(ownedDatabaseUrl).toThrow('SEC119_POSTGRES_URL is required');
        for (const [url, ambient] of [
          [owned.replace('127.0.0.1', 'db.example.test'), undefined],
          [owned.replace('bp_job_sec119_admission', 'postgres'), undefined],
          [owned, `${owned}_other`],
          [owned, ''],
        ]) {
          process.env.SEC119_POSTGRES_URL = url;
          process.env.DATABASE_URL = ambient ?? url;
          expect(ownedDatabaseUrl).toThrow(
            'SEC-119 requires an explicit owned loopback bp_job_sec119_* database',
          );
        }
        process.env.SEC119_POSTGRES_URL = owned;
        process.env.DATABASE_URL = owned;
        expect(ownedDatabaseUrl()).toBe(owned);
      } finally {
        restoreEnv('SEC119_POSTGRES_URL', prior.SEC119_POSTGRES_URL);
        restoreEnv('DATABASE_URL', prior.DATABASE_URL);
      }
    });
  });
}

function registerPostgresProof(): void {
  beforeAll(async () => {
    ownedDatabaseUrl();
    db = new PrismaService();
    await db.$connect();
    service = new FinanceSettlementsService(db);
    legacy = new LegacySettlementDelegationService(db, service);
  });
  afterAll(async () => db?.$disconnect());

  beforeEach(async () => {
    fixture = await seedEffectFenceFixture(db);
    holderId = fixture.ids.staff;
  });

  describe.each(routes)('SEC-119 PostgreSQL %s', (route) => {
    it.each([
      'missing',
      'sibling-school',
      'suspended',
      'terminated',
      'soft-deleted',
    ])(
      'refuses %s custody with zero persisted ledger, collection and audit effects',
      async (scenario) => {
        if (scenario === 'missing') {
          await db.staff.deleteMany({
            where: {
              id: holderId,
              tenant_id: fixture.ids.tenant,
              organization_id: fixture.ids.school,
            },
          });
        }
        if (scenario !== 'missing') {
          let school = fixture.ids.school;
          if (scenario === 'sibling-school') {
            school = randomUUID();
            await db.$transaction(async (tx) => {
              await tx.organizations.create({
                data: {
                  id: school,
                  tenant_id: fixture.ids.tenant,
                  name: 'Synthetic sibling school',
                  type: 'school',
                  is_active: true,
                },
              });
              await tx.schools.create({
                data: {
                  tenant_id: fixture.ids.tenant,
                  organization_id: school,
                  name: 'Synthetic sibling school',
                },
              });
            });
          }
          await db.staff.updateMany({
            where: {
              id: holderId,
              tenant_id: fixture.ids.tenant,
              organization_id: fixture.ids.school,
            },
            data: { organization_id: school },
          });
          if (scenario === 'suspended' || scenario === 'terminated') {
            await db.staff.updateMany({
              where: {
                id: holderId,
                tenant_id: fixture.ids.tenant,
                organization_id: school,
              },
              data: { employment_status: scenario },
            });
          }
          if (scenario === 'soft-deleted') {
            await db.staff.updateMany({
              where: {
                id: holderId,
                tenant_id: fixture.ids.tenant,
                organization_id: school,
              },
              data: { deleted_at: new Date() },
            });
          }
        }
        await expect(record(route)).rejects.toMatchObject({
          code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
        });
        expect(await facts()).toEqual({ ledger: 0, collection: 0, audit: 0 });
      },
    );

    it('stores one staff-id custody fact and its exact projection and audit atomically', async () => {
      expect(holderId).not.toBe(fixture.ids.actor);
      const out = await record(route);
      expect(await facts()).toEqual({ ledger: 1, collection: 1, audit: 1 });
      const where = {
        id: out.id,
        tenant_id: fixture.ids.tenant,
        organization_id: fixture.ids.school,
      };
      expect(await db.ledger_settlements.findFirst({ where })).toMatchObject({
        custody_holder_id: holderId,
        recorded_by: fixture.ids.actor,
      });
      const projected = await db.collection_settlements.findFirstOrThrow({
        where,
      });
      expect(projected.amount.toFixed(2)).toBe('100.00');
      expect(out.money.amount).toBe('100.00');
      expect((await record(route)).replayed).toBe(true);
      expect(await facts()).toEqual({ ledger: 1, collection: 1, audit: 1 });
    });
  });

  it('refuses another tenant staff id without persisting any settlement effect', async () => {
    const foreign = await seedEffectFenceFixture(db);
    fixture.body.custody_holder_id = foreign.ids.staff;
    await expect(record('canonical')).rejects.toMatchObject({
      code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
    });
    expect(await facts()).toEqual({ ledger: 0, collection: 0, audit: 0 });
  });
}

// Branch on presence only: a present but unowned URL still registers the
// database cases, and their beforeAll refuses it.
if (process.env.SEC119_POSTGRES_URL) registerPostgresProof();
else registerAdmissionProof();
