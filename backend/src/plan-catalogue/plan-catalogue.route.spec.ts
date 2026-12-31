// Feature 93, "Plan catalogue" (PLC-1 to PLC-3, PLC-5), through the real routes.
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { bootPlanCatalogue, LABELLED } from './plan-catalogue.spec-helper';

const BASE = '/platform/plan-catalogue';

const entry = {
  features: () => ({
    id: randomUUID(),
    key: 'library',
    name: 'Library',
    base_price: '1500.50',
  }),
  parameters: () => ({
    id: randomUUID(),
    key: 'max_seats',
    name: 'Seats',
    unit: 'student',
    pricing_tiers: [
      { min: 1, max: 100, price_per_unit: '10' },
      { min: 101, max: 500, price_per_unit: '8.50' },
    ],
  }),
  addons: () => ({
    id: randomUUID(),
    key: 'sms',
    name: 'SMS',
    price: '250',
  }),
  'pricing-rules': () => ({
    id: randomUUID(),
    rule_type: 'annual_prepay',
    config: { discount_pct: 10 },
  }),
};
type Kind = keyof typeof entry;
const KINDS = Object.keys(entry) as Kind[];
const TABLE = {
  features: 'plan_feature_catalog',
  parameters: 'plan_parameter_catalog',
  addons: 'plan_addon_catalog',
  'pricing-rules': 'plan_pricing_rules',
} as const;

import { undeclaredResponseKeys } from '../common/validation/response-projection';
import {
  PlanCatalogueEntryDto,
  PlanCataloguePageDto,
} from './dto/plan-catalogue.dto';

describe('plan catalogue lifecycles (feature 93 PLC-1 to PLC-3, PLC-5)', () => {
  let w: Awaited<ReturnType<typeof bootPlanCatalogue>>;
  beforeEach(async () => {
    w = await bootPlanCatalogue();
  });
  afterEach(() => w.close());

  const rows = (kind: Kind) => w.tables[TABLE[kind]].rows;

  it.each(KINDS)(
    'PLC-AC1 a grant-only operator creates %s inactive, then activates and retires it',
    async (kind) => {
      const body = entry[kind]();
      const created = await w.post(`${BASE}/${kind}`, body);
      expect(created.status).toBe(201);
      expect(created.body).toMatchObject({ id: body.id, is_active: false });
      expect(rows(kind)).toHaveLength(1);
      expect(rows(kind)[0].is_active).toBe(false);

      const on = await w.post(`${BASE}/${kind}/${body.id}/activate`);
      expect(on.status).toBe(200);
      expect(rows(kind)[0].is_active).toBe(true);
      const listed = await w.get(`${BASE}/${kind}`);
      expect(listed.status).toBe(200);
      expect(listed.body.items).toEqual([
        expect.objectContaining({ id: body.id, is_active: true }),
      ]);

      // The interceptor projects onto these DTOs: nothing may be stripped.
      for (const view of [created.body, on.body])
        expect(undeclaredResponseKeys(PlanCatalogueEntryDto, view)).toEqual([]);
      expect(undeclaredResponseKeys(PlanCataloguePageDto, listed.body)).toEqual(
        [],
      );

      const off = await w.post(`${BASE}/${kind}/${body.id}/retire`);
      expect(off.status).toBe(200);
      expect(rows(kind)[0].is_active).toBe(false);
      expect(
        (await w.post(`${BASE}/${kind}/${randomUUID()}/activate`)).status,
      ).toBe(404);
    },
  );

  it.each(KINDS)(
    'PLC-AC2 refuses %s writes and lists without a live grant',
    async (kind) => {
      const url = `${BASE}/${kind}`;
      const anonymous = await request(w.app.getHttpServer()).post(url);
      expect(anonymous.status).toBe(401);
      expect((await w.post(url, entry[kind](), LABELLED)).status).toBe(403);
      expect((await w.get(url, LABELLED)).status).toBe(403);
      w.revoke();
      expect((await w.post(url, entry[kind]())).status).toBe(403);
      expect((await w.post(`${url}/${randomUUID()}/activate`)).status).toBe(
        403,
      );
      expect(rows(kind)).toHaveLength(0);
    },
  );

  it('PLC-AC2 refuses a support session before any catalogue read or write', async () => {
    const token = 'x'.repeat(40);
    const url = `${BASE}/features`;
    const read = await w.get(url).set('x-impersonation-token', token);
    const write = await w
      .post(url, entry.features())
      .set('x-impersonation-token', token);
    expect(read.status).toBe(403);
    expect(write.status).toBe(403);
    expect(rows('features')).toHaveLength(0);
  });

  it.each(KINDS)(
    'PLC-AC3 %s: a replay answers the stored entry, other content is refused',
    async (kind) => {
      const body = entry[kind]();
      await w.post(`${BASE}/${kind}`, body);
      const replay = await w.post(`${BASE}/${kind}`, body);
      expect(replay.status).toBe(201);
      expect(replay.body.id).toBe(body.id);
      const other = { ...entry[kind](), id: body.id };
      if ('name' in other) other.name = 'Other';
      else Object.assign(other, { config: { discount_pct: 20 } });
      expect((await w.post(`${BASE}/${kind}`, other)).status).toBe(409);
      expect(rows(kind)).toHaveLength(1);
    },
  );

  it('PLC-AC3 refuses a reused key and a second active rule of one type', async () => {
    await w.post(`${BASE}/features`, entry.features());
    const sameKey = await w.post(`${BASE}/features`, entry.features());
    expect(sameKey.status).toBe(409);

    const first = entry['pricing-rules']();
    const second = { ...entry['pricing-rules'](), config: { discount_pct: 5 } };
    await w.post(`${BASE}/pricing-rules`, first);
    await w.post(`${BASE}/pricing-rules`, second);
    const activate = (id: string) =>
      w.post(`${BASE}/pricing-rules/${id}/activate`);
    expect((await activate(first.id)).status).toBe(200);
    expect((await activate(first.id)).status).toBe(200);
    expect((await activate(second.id)).status).toBe(409);
    expect(rows('pricing-rules').filter((r) => r.is_active)).toHaveLength(1);
  });

  it('PLC-AC4 refuses inexact amounts, overlapping tiers and malformed rules', async () => {
    const refused: [Kind, object][] = [
      ['features', { ...entry.features(), base_price: 1500.5 }],
      ['features', { ...entry.features(), base_price: '1.005' }],
      ['addons', { ...entry.addons(), price: '-1' }],
      [
        'parameters',
        {
          ...entry.parameters(),
          pricing_tiers: [
            { min: 1, max: 100, price_per_unit: '10' },
            { min: 100, max: 200, price_per_unit: '9' },
          ],
        },
      ],
      [
        'pricing-rules',
        { ...entry['pricing-rules'](), config: { discount_pct: 101 } },
      ],
      ['pricing-rules', { ...entry['pricing-rules'](), rule_type: 'other' }],
    ];
    for (const [kind, body] of refused) {
      const res = await w.post(`${BASE}/${kind}`, body);
      expect([body, res.status]).toEqual([body, 400]);
    }
    for (const kind of KINDS) expect(rows(kind)).toHaveLength(0);
  });

  it('PLC-AC1 pages the operator list by id, at most 100', async () => {
    for (const key of ['a', 'b', 'c'])
      await w.post(`${BASE}/addons`, { ...entry.addons(), key });
    const one = await w.get(`${BASE}/addons?limit=2`);
    expect(one.body.items).toHaveLength(2);
    const two = await w.get(
      `${BASE}/addons?limit=2&after=${one.body.next_after}`,
    );
    expect(two.body.items).toHaveLength(1);
    expect(two.body.next_after).toBeNull();
    expect((await w.get(`${BASE}/addons?limit=101`)).status).toBe(400);
    expect((await w.get(`${BASE}/unknown`)).status).toBe(400);
  });
});
