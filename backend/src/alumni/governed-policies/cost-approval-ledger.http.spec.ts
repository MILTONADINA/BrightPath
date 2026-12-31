/**
 * J174, feature-47 CO-4: one cost-owner amount is the same number in the
 * request, the approval and the stored ledger receipt, through the real routes,
 * guards, ports and named-approver reader. Only authentication and the database
 * are replaced.
 */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  moduleOver,
  SCHOOL,
  TENANT,
  type Row,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { fromMinorUnits } from '../../finance-adjustments/finance-adjustments-money.helper';
import { AlumniModule } from '../alumni.module';
import { APPROVER, approvalWorld } from './approval-route.spec-helper';

const ROUTE = '/alumni/cost-owner-approvals';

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
    const w = approvalWorld('alumni.cost_owner.request', 'alumni.cost_owner');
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
