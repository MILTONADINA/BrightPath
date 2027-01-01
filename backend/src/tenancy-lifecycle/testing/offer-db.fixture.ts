import { Prisma } from '@prisma/client';
import type { CommercialOfferRow } from '../commercial-offer-terms.helper';
import { offerTermsDigest } from '../commercial-offer-terms.helper';

export const TENANT_A = '11111111-1111-4111-8111-111111111111';
export const TENANT_B = '33333333-3333-4333-8333-333333333333';
export const AUTHOR = '22222222-2222-4222-8222-222222222222';
export const APPROVER = '44444444-4444-4444-8444-444444444444';
export const NOW = new Date('2026-11-10T12:00:00Z');

export function offerRow(
  over: Partial<CommercialOfferRow> = {},
): CommercialOfferRow {
  return {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    offer_key: 'pilot-agreement',
    version: 1,
    plan_code: 'pilot',
    eligible_tenant_id: TENANT_A,
    cohort: null,
    country_code: 'KE',
    currency: 'KES',
    price_amount: new Prisma.Decimal('0'),
    billing_period: 'agreement',
    tax_code: 'EXEMPT',
    tax_rate: new Prisma.Decimal('0'),
    entitlements: { attendance: true },
    trial_days: null,
    trial_conversion: null,
    terms_ref: 'OWNER-COMMERCIAL-001#agreement-1',
    state: 'approved',
    authored_by: AUTHOR,
    approved_by: APPROVER,
    approved_at: new Date('2026-11-01T00:00:00Z'),
    valid_from: new Date('2026-11-01T00:00:00Z'),
    valid_to: new Date('2027-04-30T00:00:00Z'),
    // LB-06-F05 decided value (entitlement expiry); an explicit offer term.
    entitlement_ends_at: new Date('2027-06-30T00:00:00Z'),
    intent_id: 'offer-intent-1',
    request_digest: 'x',
    created_at: new Date('2026-11-01T00:00:00Z'),
    ...over,
  };
}

export function presented(offer: CommercialOfferRow, intent = 'intent-1') {
  return {
    offer_id: offer.id,
    offer_version: offer.version,
    terms_digest: offerTermsDigest(offer),
    intent_id: intent,
  };
}

/** In-memory double of the tables the offer, activation and trial services touch. */
type Row = Record<string, unknown>;

/** The where-filters the offer, activation and trial services send. */
interface Where extends Row {
  state?: string | { in: unknown[] };
  authored_by?: { not?: unknown };
  tenant_id_intent_id?: { tenant_id?: unknown; intent_id?: unknown };
}
type ByWhere = { where: Where };
type WithData = { data: Row };

export function makeOfferDb(
  offers: CommercialOfferRow[] = [],
  priorSubscriptions: Row[] = [],
) {
  const terms: Row[] = [];
  const trials: Row[] = [];
  const audits: Row[] = [];
  const tenants: Row[] = [TENANT_A, TENANT_B].map((id) => ({
    id,
    country_code: 'KE',
    currency: 'KES',
    // Match writeProvisioningAggregate: admission stays closed until activation.
    status: 'pending',
    subscription_status: 'pending',
  }));
  /** tenant_subscription rows, one per tenant_id (the table's unique key). */
  const subscriptions: Row[] = priorSubscriptions.map((r) => ({ ...r }));
  const subscriptionWrites = jest.fn();
  const subscriptionView = (row: Row) => ({
    id: row.id,
    status: row.status,
    current_period_end: row.current_period_end ?? null,
  });
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: TENANT_A }]),
    tenants: {
      findUniqueOrThrow: jest.fn(({ where }: ByWhere) => {
        const row = tenants.find((tenant) => tenant.id === where.id);
        return row
          ? Promise.resolve({ ...row })
          : Promise.reject(new Error('tenant not found'));
      }),
      findUnique: jest.fn(({ where }: ByWhere) =>
        Promise.resolve(tenants.find((row) => row.id === where.id) ?? null),
      ),
      update: jest.fn(({ where, data }: ByWhere & WithData) => {
        const row = tenants.find((tenant) => tenant.id === where.id);
        if (!row) return Promise.reject(new Error('tenant not found'));
        Object.assign(row, data);
        return Promise.resolve(row);
      }),
    },
    commercial_offers: {
      findUnique: jest.fn(({ where }: ByWhere) =>
        Promise.resolve(
          offers.find(
            (o) =>
              (!where.eligible_tenant_id ||
                o.eligible_tenant_id === where.eligible_tenant_id) &&
              (where.id ? o.id === where.id : o.intent_id === where.intent_id),
          ) ?? null,
        ),
      ),
      findFirst: jest.fn(({ where }: ByWhere) => {
        const rows = offers
          .filter(
            (o) =>
              o.offer_key === where.offer_key &&
              (!where.eligible_tenant_id ||
                o.eligible_tenant_id === where.eligible_tenant_id) &&
              (!where.state || o.state === where.state),
          )
          .sort((a, b) => b.version - a.version);
        return Promise.resolve(rows[0] ?? null);
      }),
      findMany: jest.fn(({ where }: ByWhere) =>
        Promise.resolve(
          offers
            .filter(
              (o) =>
                o.eligible_tenant_id === where.eligible_tenant_id &&
                o.state === where.state &&
                o.cohort === null &&
                o.price_amount !== null,
            )
            .sort(
              (a, b) =>
                a.offer_key.localeCompare(b.offer_key) || b.version - a.version,
            ),
        ),
      ),
      create: jest.fn(({ data }: WithData) => {
        const row = {
          id: `offer-${offers.length + 1}`,
          cohort: null,
          approved_by: null,
          approved_at: null,
          ...data,
        } as CommercialOfferRow;
        offers.push(row);
        return Promise.resolve(row);
      }),
      updateMany: jest.fn(({ where, data }: ByWhere & WithData) => {
        const row = offers.find(
          (o) =>
            o.id === where.id &&
            o.state === where.state &&
            o.authored_by !== where.authored_by?.not,
        );
        if (!row) return Promise.resolve({ count: 0 });
        Object.assign(row, data);
        return Promise.resolve({ count: 1 });
      }),
      findUniqueOrThrow: jest.fn(({ where }: ByWhere) =>
        Promise.resolve(offers.find((o) => o.id === where.id)),
      ),
    },
    tenant_subscription_terms: {
      findUnique: jest.fn(({ where }: ByWhere) =>
        Promise.resolve(
          terms.find(
            (t) =>
              t.tenant_id === where.tenant_id_intent_id?.tenant_id &&
              t.intent_id === where.tenant_id_intent_id?.intent_id,
          ) ?? null,
        ),
      ),
      findFirst: jest.fn(({ where }: ByWhere) =>
        Promise.resolve(
          terms.find(
            (t) =>
              t.tenant_id === where.tenant_id &&
              (where.effect_id ? t.effect_id === where.effect_id : true) &&
              (typeof where.state === 'string'
                ? t.state === where.state
                : where.state?.in.includes(t.state)),
          ) ?? null,
        ),
      ),
      create: jest.fn(({ data }: WithData) => {
        const row = { id: `terms-${terms.length + 1}`, ...data };
        terms.push(row);
        return Promise.resolve(row);
      }),
      updateMany: jest.fn(({ where, data }: ByWhere & WithData) => {
        const row = terms.find(
          (t) =>
            t.id === where.id &&
            t.tenant_id === where.tenant_id &&
            t.state === where.state,
        );
        if (!row) return Promise.resolve({ count: 0 });
        Object.assign(row, data);
        return Promise.resolve({ count: 1 });
      }),
    },
    // Every code these offers use is a published plan, but 'unpublished'.
    plan_catalog: {
      findUnique: jest.fn(({ where }: { where: { name: string } }) =>
        Promise.resolve(
          where.name === 'unpublished'
            ? null
            : { id: `plan-${where.name}`, is_active: true },
        ),
      ),
    },
    plan_definitions: {
      findUnique: jest.fn(() => Promise.resolve({ status: 'active' })),
    },
    tenant_trials: {
      findFirst: jest.fn(({ where }: { where: { tenant_id: string } }) =>
        Promise.resolve(
          trials.find((t) => t.tenant_id === where.tenant_id) ?? null,
        ),
      ),
      findUnique: jest.fn(({ where }: ByWhere) =>
        Promise.resolve(
          trials.find((t) => t.tenant_id === where.tenant_id) ?? null,
        ),
      ),
      create: jest.fn(({ data }: WithData) => {
        const row = { id: `trial-${trials.length + 1}`, ...data };
        trials.push(row);
        return Promise.resolve(row);
      }),
    },
    tenant_subscription: {
      findUnique: jest.fn(
        ({ where, select }: ByWhere & { select?: Record<string, boolean> }) => {
          const row = subscriptions.find(
            (r) => r.tenant_id === where.tenant_id,
          );
          if (!row) return Promise.resolve(null);
          const keys = select ? Object.keys(select) : Object.keys(row);
          return Promise.resolve(
            Object.fromEntries(keys.map((k) => [k, row[k] ?? null])),
          );
        },
      ),
      create: jest.fn(({ data }: WithData) => {
        subscriptionWrites('create', data);
        if (subscriptions.some((r) => r.tenant_id === data.tenant_id)) {
          return Promise.reject(
            new Error('unique tenant_subscription_tenant_id'),
          );
        }
        const row = {
          id: `5ab50000-0000-4000-8000-${String(subscriptions.length + 1).padStart(12, '0')}`,
          version: 1,
          ...data,
        };
        subscriptions.push(row);
        return Promise.resolve(subscriptionView(row));
      }),
      update: jest.fn(({ where, data }: ByWhere & WithData) => {
        subscriptionWrites('update', data);
        const row = subscriptions.find((r) => r.tenant_id === where.tenant_id);
        if (!row)
          return Promise.reject(new Error('record to update not found'));
        const { version: _v, ...rest } = data;
        Object.assign(row, rest, { version: Number(row.version ?? 1) + 1 });
        return Promise.resolve(subscriptionView(row));
      }),
      upsert: subscriptionWrites,
    },
    audit_logs: {
      create: jest.fn(({ data }: WithData) => {
        audits.push(data);
        return Promise.resolve(data);
      }),
    },
  };
  /**
   * Interactive-transaction double with rollback: if the callback rejects,
   * every row written inside it is discarded, as PostgreSQL would.
   */
  const tables = [terms, trials, audits, subscriptions, tenants];
  // Model the tenant row lock: a concurrent intent sees the committed replay.
  let transactionTail = Promise.resolve();
  const prisma = {
    ...tx,
    $transaction: async <T>(fn: (t: typeof tx) => Promise<T>): Promise<T> => {
      const previous = transactionTail;
      let release: (() => void) | undefined;
      transactionTail = new Promise<void>((resolve) => {
        release = resolve;
      });
      await previous;
      const before = tables.map((t) => t.map((r) => ({ ...r })));
      try {
        return await fn(tx);
      } catch (error) {
        tables.forEach((t, i) => t.splice(0, t.length, ...before[i]));
        throw error;
      } finally {
        release?.();
      }
    },
  };
  return {
    prisma,
    tx,
    offers,
    terms,
    trials,
    audits,
    subscriptions,
    tenants,
    subscriptionWrites,
  };
}
