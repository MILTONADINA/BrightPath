import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { upsertPlatformPlanAggregate } from '../platform/platform-plan-catalog-write.helper';
import {
  type ReleaseAuthorityDb,
  startReleaseAuthorityDb,
} from '../release-authority/testing/release-authority-pglite.fixtures';
import * as audit from './finance-platform-audit.helper';
import { FinancePlatformWritesService } from './finance-platform-writes.service';
import { FinanceSubscriptionCatalogService } from './finance-subscription-catalog.service';

/**
 * Feature 19 FR-034 against the repository's whole migration chain (PGlite)
 * through the real Prisma client: one id serves the price-list write, the
 * released list and the released delete.
 */
jest.setTimeout(180_000);

const saved = { ...process.env };
let db: ReleaseAuthorityDb;
let catalog: FinanceSubscriptionCatalogService;
let writes: FinancePlatformWritesService;
const tenant = randomUUID();
const admin = randomUUID();
const inUse = {
  response: { code: 'FINANCE.SUBSCRIPTION_PLAN.IN_USE' },
};

beforeAll(async () => {
  process.env.MIGRATIONS_DIR = resolve(
    __dirname,
    '../../../supabase/migrations',
  );
  process.env.PGLITE_REPLAY_MODULE = resolve(
    __dirname,
    '../../../scripts/lib/pglite-whole-chain-replay.mjs',
  );
  db = await startReleaseAuthorityDb('boot-sign-in');
  catalog = new FinanceSubscriptionCatalogService(db.prisma);
  writes = new FinancePlatformWritesService(db.prisma);
  await db.prisma.$executeRaw`INSERT INTO public.tenants
    (id, name, type, slug, country_code, currency, timezone)
    VALUES (${tenant}::uuid, 'Plan proof', 'school', 'finance-plan-proof',
      'KE', 'KES', 'Africa/Nairobi')`;
  // The audit row names the acting administrator, who must exist.
  await db.prisma.$executeRaw`INSERT INTO auth.users (id)
    VALUES (${admin}::uuid)`;
  await db.prisma.$executeRaw`INSERT INTO public.users
    (id, tenant_id, email, first_name, last_name)
    VALUES (${admin}::uuid, ${tenant}::uuid, 'plan-admin@example.test',
      'Synthetic', 'Administrator')
    ON CONFLICT (id) DO NOTHING`;
});

afterAll(async () => {
  await db?.stop();
  process.env = { ...saved };
});

const create = (tier: string) =>
  upsertPlatformPlanAggregate(db.prisma, {
    name: `Plan ${tier}`,
    tier,
    monthly_price: '19.99',
    yearly_price: '199.90',
  });
const listed = async (id: string) =>
  (await catalog.listPlans()).find((plan) => plan.id === id);
const remove = (id: string, tenantId: string = tenant) =>
  writes.deleteSubscriptionPlan(admin, tenantId, id);
const flag = async (id: string) =>
  (await db.prisma.plan_catalog.findUnique({ where: { id } }))?.is_active;

it('FR-034 writes, lists, edits and deletes a plan by one id', async () => {
  const id = await create('proof-round-trip');
  expect(await listed(id)).toEqual({
    id,
    name: 'Plan proof-round-trip',
    code: 'proof-round-trip',
    description: undefined,
    tier: 'proof-round-trip',
    price_monthly: '19.99',
    price_annually: '199.90',
    currency: null,
  });
  await expect(
    upsertPlatformPlanAggregate(db.prisma, {
      id,
      name: 'Renamed',
      tier: 'proof-round-trip',
      monthly_price: '21.50',
    }),
  ).resolves.toBe(id);
  expect(await listed(id)).toMatchObject({
    name: 'Renamed',
    price_monthly: '21.50',
  });
  await expect(remove(id)).resolves.toEqual({ success: true });
  expect(await listed(id)).toBeUndefined();
  // The row stays, deactivated, with its audit record.
  expect(await flag(id)).toBe(false);
  expect(
    await db.prisma.audit_logs.count({
      where: {
        tenant_id: tenant,
        resource_type: 'SubscriptionPlan',
        resource_id: id,
      },
    }),
  ).toBe(1);
  await expect(remove(id)).rejects.toMatchObject({ status: 404 });
  await expect(remove(randomUUID())).rejects.toMatchObject({ status: 404 });
});

it('FR-034 lists a catalog-only plan with no flag and no annual price, and deletes by a definition id', async () => {
  const bare = await db.prisma.plan_catalog.create({
    data: {
      name: 'proof-bare',
      display_name: 'Bare',
      monthly_price_cents: 5,
      is_active: null,
    },
  });
  expect(await listed(bare.id)).toMatchObject({
    price_monthly: '0.05',
    price_annually: null,
  });
  await expect(remove(bare.id)).resolves.toEqual({ success: true });

  const id = await create('proof-definition-id');
  const definition = await db.prisma.plan_definitions.findUnique({
    where: { tier: 'proof-definition-id' },
  });
  await expect(remove(definition!.id)).resolves.toEqual({ success: true });
  expect(await flag(id)).toBe(false);
});

it('FR-034 refuses while a subscription holds the plan or an unpaid invoice targets it', async () => {
  const held = await create('proof-held');
  const subscription = await db.prisma.tenant_subscription.create({
    data: { tenant_id: tenant, plan_id: held, status: 'cancelled' },
  });
  await expect(remove(held)).rejects.toMatchObject(inUse);
  expect(await flag(held)).toBe(true);
  await db.prisma.tenant_subscription.delete({
    where: { id: subscription.id },
  });

  const day = new Date('2026-12-22T00:00:00Z');
  const invoice = await db.prisma.subscription_invoices.create({
    data: {
      tenant_id: tenant,
      invoice_number: 'PROOF-1',
      amount: '19.99',
      total_amount: '19.99',
      currency: 'KES',
      billing_period_start: day,
      billing_period_end: day,
      due_date: day,
      status: 'pending',
      line_items: [
        { description: 'other line' },
        { checkout_kind: 'plan_upgrade_v1', target_plan_id: held },
      ],
    },
  });
  // Every state the database can still collect on: only cancelled, void,
  // refunded and paid are closed.
  for (const status of [
    'pending',
    'partial',
    'overdue',
    'PENDING',
    'draft',
    'sent',
    null,
  ]) {
    await db.prisma.subscription_invoices.update({
      where: { id: invoice.id },
      data: { status },
    });
    await expect(remove(held)).rejects.toMatchObject(inUse);
  }
  // The checkout stores the id as the request spelled it.
  await db.prisma.subscription_invoices.update({
    where: { id: invoice.id },
    data: {
      status: 'pending',
      line_items: [
        {
          checkout_kind: 'plan_upgrade_v1',
          target_plan_id: held.toUpperCase(),
        },
      ],
    },
  });
  await expect(remove(held)).rejects.toMatchObject(inUse);
  // An invoice for one plan holds no other plan, and only a plan checkout
  // line holds any.
  const other = await create('proof-other');
  await db.prisma.subscription_invoices.update({
    where: { id: invoice.id },
    data: {
      line_items: [
        { checkout_kind: 'plan_upgrade_v1', target_plan_id: held },
        { description: 'a note that names a plan', target_plan_id: other },
      ],
    },
  });
  await expect(remove(other)).resolves.toEqual({ success: true });
  // A closed invoice moves nobody. (The database keeps 'paid' only for an
  // invoice that its payments cover, so these are the other closed states.)
  for (const status of ['cancelled', 'void', 'refunded']) {
    await db.prisma.plan_catalog.update({
      where: { id: held },
      data: { is_active: true },
    });
    const closed = await db.prisma.subscription_invoices.update({
      where: { id: invoice.id },
      data: { status },
    });
    expect(closed.status).toBe(status);
    await expect(remove(held)).resolves.toEqual({ success: true });
  }
});

// The failure is raised in the process, not by the database: the in-process
// test server loses reply framing after a database error.
it('FR-034 keeps the plan when its audit row cannot be written', async () => {
  const id = await create('proof-audit');
  const failing = jest
    .spyOn(audit, 'logSubscriptionPlanDeletion')
    .mockRejectedValueOnce(new Error('audit down'));
  await expect(remove(id)).rejects.toThrow('audit down');
  expect(await flag(id)).toBe(true);
  failing.mockRestore();
});
