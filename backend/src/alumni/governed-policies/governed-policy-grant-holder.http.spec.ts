/**
 * J137, J173 and J174: the alumni governed policy routes admit a person who
 * holds only the stored preparer grant, through the real module, routes,
 * guards, ports and reader. Only authentication and the database are replaced.
 */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  refusals,
  SCHOOL,
  type Row,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { AlumniModule } from '../alumni.module';

const ROUTES = [
  [
    'J137 directory disclosure',
    '/alumni/directory-disclosure-policies',
    'alumni.directory_disclosure.propose',
  ],
  [
    'J173 quiet hours',
    `/alumni/quiet-hours-policies?organizationId=${SCHOOL}`,
    'alumni.quiet_hours.propose',
  ],
  [
    'J174 cost owner',
    '/alumni/cost-owner-approvals',
    'alumni.cost_owner.request',
  ],
] as const;

/**
 * The shared world ignores `distinct`, which the acting-school port relies on;
 * this honours it for the one column asked, as the database does.
 */
function world() {
  const built = grantWorld();
  const grants = built.db.access_grants as {
    findMany: (query?: { distinct?: string[] }) => Promise<Row[]>;
  };
  const read = grants.findMany;
  grants.findMany = async (query) => {
    const rows = await read(query);
    const column = query?.distinct?.[0];
    return column
      ? [...new Map(rows.map((row) => [row[column], row])).values()]
      : rows;
  };
  return built;
}

describe.each(ROUTES)(
  '%s: stored grant-only holder',
  (_name, path, capability) => {
    let app: INestApplication;
    const over = async (w: ReturnType<typeof world>, user: Row = {}) => {
      app = await moduleOver(w, [AlumniModule], user);
      return request(app.getHttpServer());
    };
    afterEach(async () => {
      await app?.close();
    });

    it('reads the list with no role label row', async () => {
      const w = world();
      w.named(capability);
      const res = await (await over(w)).get(path);
      expect(res.status).toBe(200);
      expect(res.body.data).toEqual([]);
      expect(w.rows('user_roles')).toEqual([]);
    });

    it.each(refusals(capability))('refuses %s', async (_case, arrange) => {
      const w = world();
      arrange(w);
      const res = await (await over(w)).get(path);
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.status).toBeLessThan(500);
    });

    it('refuses the holder identity while impersonated', async () => {
      const w = world();
      w.named(capability);
      const res = await (
        await over(w, { actorSub: '30000000-0000-4000-8000-000000000009' })
      ).get(path);
      expect(res.status).toBe(403);
    });
  },
);

describe('J174 request by a stored grant-only holder', () => {
  let app: INestApplication;
  afterEach(async () => {
    await app?.close();
  });

  it.each([
    ['KES', 201],
    ['XXX', 400],
  ])('answers a request in %s with %d', async (currency, status) => {
    const w = world();
    w.named('alumni.cost_owner.request');
    app = await moduleOver(w, [AlumniModule]);
    const res = await request(app.getHttpServer())
      .post('/alumni/cost-owner-approvals')
      .send({
        intentId: 'intent-0001',
        reason: 'term budget',
        evidenceRef: 'minute 4',
        provenance: 'school meeting',
        purpose: 'EVENT_REMINDER',
        channel: 'SMS',
        budgetReference: 'budget line 12',
        amountMinor: '250000',
        currency,
        expiresAt: null,
      });
    expect(res.status).toBe(status);
    expect(w.rows('alumni_governed_policy_receipts')).toHaveLength(
      status === 201 ? 1 : 0,
    );
    // What the approver's card reads comes back from the real projection.
    const list = await request(app.getHttpServer()).get(
      '/alumni/cost-owner-approvals',
    );
    const stored = {
      amountMinor: '250000',
      currency: 'KES',
      budgetReference: 'budget line 12',
      expiresAt: null,
    };
    expect(list.body.data.map((r: { values: Row }) => r.values)).toEqual(
      status === 201 ? [expect.objectContaining(stored)] : [],
    );
    expect(w.rows('user_roles')).toEqual([]);
  });
});
