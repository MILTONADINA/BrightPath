import { Client, Pool } from 'pg';
import type { PoolClient } from 'pg';
import { PgBillingDatabase } from './billing-database';
import { SaasBillingLifecycleAdapter } from './saas-billing-lifecycle.adapter';
import { fixture, scope, verified } from './billing-period.spec-helper';

describe('existing lifecycle and PostgreSQL adapters', () => {
  it('passes exact frozen wire fields to existing renewal and collection services', async () => {
    const f = fixture();
    const period = await f.service.open(
      scope.tenantId,
      scope.schoolId,
      scope.firstStartsAt,
    );
    const renewal = {
      renew: jest.fn().mockResolvedValue({
        term: { id: 'term-1' },
        collection_intent: { id: 'intent-1', effect_id: 'effect-1' },
      }),
    };
    const collection = {
      reconcile: jest.fn().mockResolvedValue({ converged: true }),
    };
    const adapter = new SaasBillingLifecycleAdapter(f.db, renewal, collection);
    expect(await adapter.renew(period)).toEqual(f.link);
    expect(renewal.renew).toHaveBeenCalledWith(
      scope.subscriptionId,
      {
        intent_id: period.id,
        base_version: 4,
        term_no: 1,
        starts_at: scope.firstStartsAt,
        ends_at: '2026-02-01T00:00:00.000Z',
        plan_version_id: 'all-modules-v1',
        price_version_id: 'prices-v1',
        currency: 'USD',
        amount: '102.00',
        method: 'provider',
      },
      { userId: null, kind: 'job' },
      scope.schoolId,
    );
    const payment = verified(period, f.link);
    await adapter.reconcile(period, f.link, payment);
    expect(collection.reconcile).toHaveBeenCalledWith(
      scope.subscriptionId,
      f.link.intentId,
      {
        effect_id: f.link.effectId,
        outcome: 'settled',
        evidence_ref: 'payment-1',
        settled_amount: '102.00',
        currency: 'USD',
        provider_ref: 'provider-1',
      },
      { userId: null, kind: 'job' },
    );
    await expect(
      adapter.reconcile(period, f.link, { ...payment, amountMinor: '1' }),
    ).rejects.toThrow('BILLING_PAYMENT_UNVERIFIED');
    expect(collection.reconcile).toHaveBeenCalledTimes(1);
    f.setSubscriptionExists(false);
    await expect(adapter.renew(period)).rejects.toThrow(
      'BILLING_SUBSCRIPTION_NOT_FOUND',
    );
    expect(
      f.queries.find((q) => q.text.includes('SELECT version'))?.values,
    ).toEqual([scope.tenantId, scope.subscriptionId]);
  });
  it('commits successful SQL, rolls back failure and always releases its own connection', async () => {
    const client = new Client() as PoolClient;
    client.release = jest.fn();
    const query = jest.spyOn(client, 'query').mockImplementation(async () => ({
      rows: [],
      rowCount: 0,
      command: 'SELECT',
      oid: 0,
      fields: [],
    }));
    const pool = new Pool();
    jest.spyOn(pool, 'connect').mockImplementation(async () => client);
    const db = new PgBillingDatabase(pool);
    expect(
      await db.transaction(async (sql) => {
        await sql.query('SELECT 1', []);
        await sql.query('SELECT 2');
        return 'committed';
      }),
    ).toBe('committed');
    expect(query.mock.calls.map((c) => c[0])).toEqual([
      'BEGIN',
      'SELECT 1',
      'SELECT 2',
      'COMMIT',
    ]);
    query.mockClear();
    await expect(
      db.transaction(async () => {
        throw new Error('failed write');
      }),
    ).rejects.toThrow('failed write');
    expect(query.mock.calls.map((c) => c[0])).toEqual(['BEGIN', 'ROLLBACK']);
    expect(client.release).toHaveBeenCalledTimes(2);
    await pool.end();
  });
});
