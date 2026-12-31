/**
 * J174, feature-47 CO-4: one cost-owner amount is the same number in the
 * request, the approval and the stored ledger receipt, through the real routes,
 * guards, ports and named-approver reader. Only authentication and the database
 * are replaced.
 */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { approverOperation } from '../../approver-grants/approver-families';
import {
  grantWorld,
  moduleOver,
  SCHOOL,
  TENANT,
  type Row,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { ROLE_CAPABILITIES } from '../../auth/role-grants/first-school-role.catalogue';
import { fromMinorUnits } from '../../finance-adjustments/finance-adjustments-money.helper';
import { AlumniModule } from '../alumni.module';

const APPROVER = '30000000-0000-4000-8000-000000000003';
const ROUTE = '/alumni/cost-owner-approvals';

function world() {
  const built = grantWorld();
  const grants = built.db.access_grants as {
    findMany: (query?: {
      distinct?: string[];
      where?: Row & { operations?: { equals?: string[] } };
    }) => Promise<Row[]>;
  };
  const read = grants.findMany;
  // Two reads the shared world does not model, answered as the database does:
  // array equality on `operations`, and `distinct` on one column.
  grants.findMany = async (query) => {
    const exact = query?.where?.operations?.equals;
    let rows = await read(
      exact ? { ...query, where: { ...query.where, operations: {} } } : query,
    );
    if (exact)
      rows = rows.filter(
        (row) => JSON.stringify(row.operations) === JSON.stringify(exact),
      );
    const column = query?.distinct?.[0];
    return column
      ? [...new Map(rows.map((row) => [row[column], row])).values()]
      : rows;
  };
  built.db.$queryRaw = () =>
    Promise.resolve([{ epoch_ms: Date.now(), isolation: 'read committed' }]);
  built.rows('profiles').push({
    id: APPROVER,
    tenant_id: TENANT,
    status: 'active',
    archived_at: null,
  });
  built.named('alumni.cost_owner.request');
  built.grant({
    principal_id: APPROVER,
    role: 'teacher',
    operations: [...ROLE_CAPABILITIES.teacher],
  });
  built.grant({
    principal_id: APPROVER,
    operations: [approverOperation('alumni.cost_owner')],
  });
  return built;
}

describe('J174 cost-owner amount from request to ledger receipt', () => {
  let app: INestApplication;
  afterEach(async () => {
    await app?.close();
  });

  it.each([
    ['MGA', '250050', '2500.50'],
    ['SOS', '250050', '2500.50'],
    ['UGX', '2500', '2500'],
    ['TND', '2500500', '2500.500'],
  ])('%s', async (currency, amountMinor, major) => {
    const w = world();
    const evidence = {
      reason: 'term budget',
      evidenceRef: 'minute 4',
      provenance: 'school meeting',
    };
    app = await moduleOver(w, [AlumniModule]);
    const asked = await request(app.getHttpServer())
      .post(ROUTE)
      .send({
        ...evidence,
        intentId: 'request-0001',
        purpose: 'EVENT_REMINDER',
        channel: 'SMS',
        budgetReference: 'budget line 12',
        amountMinor,
        currency,
        expiresAt: null,
      });
    expect(asked.status).toBe(201);
    expect(asked.body.receipt.values).toMatchObject({ amountMinor, currency });
    await app.close();

    app = await moduleOver(w, [AlumniModule], { sub: APPROVER });
    const approved = await request(app.getHttpServer())
      .post(`${ROUTE}/${asked.body.receipt.id}/approve`)
      .send({ ...evidence, intentId: 'approve-0001', expectedVersion: 0 });
    expect(approved.body).toMatchObject({
      receipt: { values: { amountMinor, currency } },
    });
    expect(approved.status).toBeLessThan(300);

    const list = await request(app.getHttpServer()).get(ROUTE);
    expect(
      list.body.data.map((r: { values: Row }) => [
        r.values.amountMinor,
        r.values.currency,
      ]),
    ).toEqual([
      [amountMinor, currency],
      [amountMinor, currency],
    ]);

    const ledger = w
      .rows('alumni_governed_policy_receipts')
      .filter((r) => r.operation === 'COST_APPROVE');
    expect(ledger).toHaveLength(1);
    expect(ledger[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      currency,
      amount_minor: BigInt(amountMinor),
    });
    expect(fromMinorUnits(ledger[0].amount_minor as bigint, currency)).toBe(
      major,
    );
    expect(w.rows('user_roles')).toEqual([]);
  });
});
