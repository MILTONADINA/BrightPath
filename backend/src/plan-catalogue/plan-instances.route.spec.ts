// Feature 93, "Plan instance lifecycle" (PLC-1, PLC-4, PLC-5), through the real
// routes, and the invoice generator that must never bill one.
import { randomUUID } from 'node:crypto';
import {
  TENANT_A,
  TENANT_B,
} from '../auth/role-grants/role-grants.spec-helper';
import { runGenerateInvoice } from '../owner/owner-invoice.helper';
import { undeclaredResponseKeys } from '../common/validation/response-projection';
import { PlanInstanceDto, PlanInstancePageDto } from './dto/plan-catalogue.dto';
import { bootPlanCatalogue, LABELLED } from './plan-catalogue.spec-helper';

const url = (tenantId: string) =>
  `/platform/tenants/${tenantId}/plan-instances`;

describe('plan instance lifecycle (feature 93 PLC-1, PLC-4, PLC-5)', () => {
  let w: Awaited<ReturnType<typeof bootPlanCatalogue>>;
  const definition = randomUUID();
  const inactive = randomUUID();
  const body = () => ({
    id: randomUUID(),
    plan_definition_id: definition,
    billing_cycle: 'monthly',
  });
  beforeEach(async () => {
    w = await bootPlanCatalogue();
    w.tables.plan_definitions.rows.push(
      { id: definition, status: 'active', monthly_price: '10' },
      { id: inactive, status: 'inactive', monthly_price: '10' },
    );
  });
  afterEach(() => w.close());
  const stored = () => w.tables.plan_instances.rows;

  it('PLC-AC5 stores a draft with no billing date, replays, lists and cancels it', async () => {
    const input = body();
    const created = await w.post(url(TENANT_A), input);
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ id: input.id, status: 'draft' });
    expect(stored()).toEqual([
      expect.objectContaining({
        tenant_id: TENANT_A,
        status: 'draft',
        started_at: null,
        next_billing_date: null,
      }),
    ]);
    expect((await w.post(url(TENANT_A), input)).status).toBe(201);
    const other = { ...input, billing_cycle: 'yearly' };
    expect((await w.post(url(TENANT_A), other)).status).toBe(409);
    expect((await w.post(url(TENANT_B), input)).status).toBe(409);
    expect(stored()).toHaveLength(1);

    expect((await w.get(url(TENANT_A))).body.items).toEqual([
      expect.objectContaining({ id: input.id }),
    ]);
    expect((await w.get(url(TENANT_B))).body.items).toEqual([]);
    expect(undeclaredResponseKeys(PlanInstanceDto, created.body)).toEqual([]);
    const page = (await w.get(url(TENANT_A))).body;
    expect(undeclaredResponseKeys(PlanInstancePageDto, page)).toEqual([]);

    const cancel = `${url(TENANT_A)}/${input.id}/cancel`;
    const foreign = `${url(TENANT_B)}/${input.id}/cancel`;
    expect((await w.post(foreign)).status).toBe(404);
    expect(stored()[0].status).toBe('draft');
    expect((await w.post(cancel)).body.status).toBe('cancelled');
    expect((await w.post(cancel)).status).toBe(200);
  });

  it('PLC-AC5 refuses a missing grant, unknown tenant, inactive definition and an active instance', async () => {
    expect((await w.post(url(TENANT_A), body(), LABELLED)).status).toBe(403);
    expect((await w.post(url(randomUUID()), body())).status).toBe(404);
    const stale = { ...body(), plan_definition_id: inactive };
    expect((await w.post(url(TENANT_A), stale)).status).toBe(404);
    const chosen = { ...body(), status: 'active' };
    expect((await w.post(url(TENANT_A), chosen)).status).toBe(400);
    expect(stored()).toHaveLength(0);

    const active = randomUUID();
    stored().push({ id: active, tenant_id: TENANT_A, status: 'active' });
    const cancel = await w.post(`${url(TENANT_A)}/${active}/cancel`);
    expect(cancel.status).toBe(409);
    expect(stored()[0].status).toBe('active');
  });

  it('PLC-AC6 neither a draft nor a cancelled instance can be invoiced', async () => {
    const input = body();
    await w.post(url(TENANT_A), input);
    const invoice = () =>
      runGenerateInvoice(w.store as never, TENANT_A, {
        planInstanceId: input.id,
        billingPeriodStart: '2026-11-01T00:00:00.000Z',
        billingPeriodEnd: '2026-11-30T00:00:00.000Z',
      });
    await expect(invoice()).rejects.toThrow('PLAN_INSTANCE_NOT_INVOICEABLE');
    await w.post(`${url(TENANT_A)}/${input.id}/cancel`);
    await expect(invoice()).rejects.toThrow('PLAN_INSTANCE_NOT_INVOICEABLE');
    expect(w.tables.subscription_invoices.rows).toHaveLength(0);
  });
});
