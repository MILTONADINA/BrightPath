/**
 * Feature 33 AC-J132-1 and AC-J133-1: the reads the work-order type and
 * site-safety screens call, through the SHIPPED module bindings. Only the
 * database and the session are replaced; no `user_roles` row exists.
 */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  PERSON,
  refusals,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { SecurityOpsModule } from './security-ops.module';

const MANAGE = 'facility.workorder.manage';
const COMPLETE = 'facility.workorder.complete';
const ORDER = '50000000-0000-4000-8000-000000000001';
const FOREIGN = '50000000-0000-4000-8000-000000000002';
const INTENT = '40000000-0000-4000-8000-000000000001';

const TYPES = '/security-ops/work-order-types';
const ORDERS = '/security-ops/work-orders';
const SAFETY = `/security-ops/work-orders/${ORDER}/safety-decisions`;

function world(): GrantWorld {
  const order = (id: string, organization_id: string): Row => ({
    id,
    tenant_id: TENANT,
    organization_id,
    type_code: 'electrical',
    title: 'Replace light',
    location_label: 'Block C',
    status: 'open',
    created_at: new Date('2026-11-12T08:00:00Z'),
  });
  return grantWorld({
    profiles: [
      {
        id: PERSON,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'active',
        archived_at: null,
      },
    ],
    facility_work_orders: [order(ORDER, SCHOOL), order(FOREIGN, SIBLING)],
  });
}

describe('J132 and J133 routes by stored grant only', () => {
  let app: INestApplication | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  const over = async (w: GrantWorld, user: Row = {}) => {
    app = await moduleOver(w, [SecurityOpsModule], user);
    return request(app.getHttpServer());
  };

  it.each([
    ['J132 types', MANAGE, TYPES],
    ['J133 orders (manage)', MANAGE, ORDERS],
    ['J133 orders (complete)', COMPLETE, ORDERS],
    ['J133 history (manage)', MANAGE, SAFETY],
    ['J133 history (complete)', COMPLETE, SAFETY],
  ])('%s admits the holder', async (_name, capability, url) => {
    const w = world();
    w.named(capability);
    await (await over(w)).get(url).expect(200);
    expect(w.rows('user_roles')).toEqual([]);
  });

  it('lists only the school’s orders and hides another school’s history', async () => {
    const w = world();
    w.named(MANAGE);
    const http = await over(w);
    const listed = await http.get(ORDERS).expect(200);
    const { data } = listed.body as { data: { id: string }[] };
    expect(data.map((row) => row.id)).toEqual([ORDER]);
    await http
      .get(`/security-ops/work-orders/${FOREIGN}/safety-decisions`)
      .expect(404);
  });

  describe.each([TYPES, ORDERS, SAFETY])('%s', (url) => {
    it.each(refusals(MANAGE))('refuses %s', async (_label, arrange) => {
      const w = world();
      arrange(w);
      const refused = await (await over(w)).get(url).expect(403);
      expect(refused.body).toMatchObject({
        code: 'SECURITY.CAPABILITY.REQUIRED',
      });
    });

    it('refuses a support session over a holder', async () => {
      const w = world();
      w.named(MANAGE);
      const http = await over(w, {
        actorSub: '30000000-0000-4000-8000-00000000000f',
        impersonationSessionId: '60000000-0000-4000-8000-000000000001',
      });
      await http.get(url).expect(403);
    });
  });

  it.each([
    [
      'type publication',
      TYPES,
      {
        id: INTENT,
        expected_version: 0,
        type_code: 'electrical',
        required_evidence_kinds: ['photo'],
      },
      'facility_work_order_types',
    ],
    [
      'safety decision',
      SAFETY,
      { id: INTENT, decision: 'site_safe' },
      'facility_work_order_safety_decisions',
    ],
  ])(
    'refuses %s for a holder with no appointment and writes nothing',
    async (_name, url, body, table) => {
      const w = world();
      w.named(MANAGE);
      const refused = await (await over(w)).post(url).send(body).expect(403);
      // This world has no database clock, so no nomination is ever current.
      expect(refused.body).toMatchObject({
        code: 'SECURITY_LIFECYCLE_AUTHORITY_REQUIRED',
      });
      expect(w.rows(table)).toEqual([]);
    },
  );
});
