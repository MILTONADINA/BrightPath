import type { QueryResultRow } from 'pg';
import type { BillingDatabase, BillingSql } from './billing-database';
import type {
  BillingPeriod,
  CountSnapshot,
  PeriodSnapshot,
  PriceSnapshot,
  RenewalLink,
  SchoolBillingScope,
  StandingProjection,
  VerifiedPayment,
} from './billing-period.types';
import { BillingPeriodService } from './billing-period.service';
import { PracticeInvoiceNumbers } from './billing-period.ports';

export const scope: SchoolBillingScope = {
  tenantId: '11111111-1111-4111-8111-111111111111',
  schoolId: '22222222-2222-4222-8222-222222222222',
  subscriptionId: '33333333-3333-4333-8333-333333333333',
  country: 'US',
  firstStartsAt: '2026-01-01T00:00:00.000Z',
  planVersion: 'all-modules-v1',
};
export const price = (over: Partial<PriceSnapshot> = {}): PriceSnapshot => ({
  version: 'prices-v1',
  regionVersion: 'regions-v1',
  region: 'world',
  country: 'US',
  cadence: 'month',
  currency: 'USD',
  rateMinor: '200',
  minimumMinor: '10000',
  effectiveAt: '2025-12-01T00:00:00.000Z',
  tax: { status: 'undetermined', rate: null },
  ...over,
});
export const count = (over: Partial<CountSnapshot> = {}): CountSnapshot => ({
  count: 51,
  cutoff: scope.firstStartsAt,
  sourceVersion: 'enrolment-v1',
  evidenceRef: 'count-1',
  ...over,
});
export function fixture() {
  const periods: BillingPeriod[] = [];
  const events: {
    period_id: string;
    kind: string;
    payload: Record<string, string>;
    revision: number;
  }[] = [];
  let now = new Date(scope.firstStartsAt);
  let revision = 0;
  let schoolExists = true;
  let subscriptionExists = true;
  let boundSchool = scope.schoolId;
  let calendar: { ends_at: Date; version: string } | null = null;
  let statementFailure = '';
  const queries: { text: string; values: readonly unknown[] }[] = [];
  const transactions: string[][] = [];
  const excess: { period_id: string; provider_ref: string }[] = [];
  let subscription = {
    status: 'active',
    cancel_at_period_end: false,
    current_period_end: null as Date | null,
    term_end: null as Date | null,
  };
  const sql: BillingSql = {
    query<R extends QueryResultRow>(
      text: string,
      values: readonly unknown[] = [],
    ): Promise<{ rows: R[] }> {
      queries.push({ text, values });
      if (statementFailure && text.includes(statementFailure))
        return Promise.reject(new Error('database unavailable'));
      let rows: QueryResultRow[] = [];
      if (text.startsWith('SELECT id FROM public.tenant_subscription'))
        rows = subscriptionExists ? [{ id: scope.subscriptionId }] : [];
      else if (text.includes('SELECT id FROM public.organizations'))
        rows = schoolExists ? [{ id: scope.schoolId }] : [];
      else if (text.includes('SELECT school_id FROM'))
        rows = [{ school_id: boundSchool }];
      else if (text.includes('clock_timestamp')) rows = [{ now }];
      else if (text.includes('SELECT id, snapshot')) rows = periods;
      else if (text.includes('AS term_end'))
        rows = subscriptionExists ? [subscription] : [];
      else if (text.includes('AS renewal_term_no'))
        rows = [{ renewal_term_no: 1 }];
      else if (text.includes('AS used_period_id'))
        rows = excess
          .filter((e) => e.provider_ref === values[2])
          .map((e) => ({ used_period_id: e.period_id }));
      else if (
        text.includes('INSERT INTO public.platform_billing_excess_charges')
      ) {
        const period_id = String(values[2]);
        const provider_ref = String(values[3]);
        if (
          !excess.some(
            (e) => e.period_id === period_id && e.provider_ref === provider_ref,
          )
        )
          excess.push({ period_id, provider_ref });
      } else if (text.includes('SELECT ends_at'))
        rows = calendar ? [calendar] : [];
      else if (text.includes('MAX(term_no)'))
        rows = [{ term_no: periods.length + 1 }];
      else if (text === 'SELECT gen_random_uuid() AS id')
        rows = [
          {
            id: `55555555-5555-4555-8555-${String(periods.length + 1).padStart(12, '0')}`,
          },
        ];
      else if (text.includes('INSERT INTO public.platform_billing_periods'))
        periods.push({
          id: String(values[0]),
          snapshot: JSON.parse(String(values[6])) as PeriodSnapshot,
        });
      else if (
        text.includes('INSERT INTO public.platform_billing_period_events')
      ) {
        const period_id = String(values[2]);
        const kind = String(values[3]);
        if (!events.some((e) => e.period_id === period_id && e.kind === kind))
          events.push({
            period_id,
            kind,
            payload: JSON.parse(String(values[4])) as Record<string, string>,
            revision: events.length + 1,
          });
      } else if (text.includes('SELECT period_id')) rows = events;
      else if (
        text.includes('INSERT INTO public.platform_billing_standing_revisions')
      )
        rows = [{ revision: ++revision }];
      else if (text.includes('SELECT version'))
        rows = subscriptionExists ? [{ version: 4 }] : [];
      else if (text.includes('SELECT provider_ref FROM'))
        rows = [{ provider_ref: 'provider-1' }];
      return Promise.resolve({ rows: rows as R[] });
    },
  };
  const db: BillingDatabase = {
    async transaction(work) {
      const start = queries.length;
      const result = await work(sql);
      transactions.push(queries.slice(start).map((q) => q.text));
      return result;
    },
  };
  const scopes = { resolve: jest.fn(() => Promise.resolve({ ...scope })) };
  const counts = {
    count: jest.fn((_scope: SchoolBillingScope, cutoff: string) =>
      Promise.resolve(count({ cutoff })),
    ),
  };
  const prices = { at: jest.fn(() => Promise.resolve(price())) };
  const numbers = new PracticeInvoiceNumbers();
  const link: RenewalLink = {
    termId: 'term-1',
    intentId: 'intent-1',
    effectId: 'effect-1',
  };
  const lifecycle = {
    renew: jest.fn(() => Promise.resolve(link)),
    // Answers with the provider reference the canonical intent settled with.
    reconcile: jest.fn(
      (_period: BillingPeriod, _link: RenewalLink, paid: VerifiedPayment) =>
        Promise.resolve<string | null>(paid.providerRef),
    ),
  };
  const payments = {
    verify: jest.fn<Promise<VerifiedPayment | null>, [string]>(() =>
      Promise.resolve(null),
    ),
  };
  let current: StandingProjection | null = null;
  const standing = {
    apply: jest.fn((p: StandingProjection) => {
      if (!current || p.revision > current.revision) current = p;
      return Promise.resolve();
    }),
  };
  const service = new BillingPeriodService(
    'practice',
    db,
    scopes,
    counts,
    prices,
    numbers,
    lifecycle,
    payments,
    standing,
  );
  return {
    service,
    db,
    sql,
    queries,
    transactions,
    excess,
    setSubscription: (value: Partial<typeof subscription>) => {
      subscription = { ...subscription, ...value };
    },
    periods,
    events,
    scopes,
    counts,
    prices,
    numbers,
    lifecycle,
    payments,
    standing,
    link,
    get current() {
      return current;
    },
    setNow: (value: string) => {
      now = new Date(value);
    },
    setCalendar: (value: typeof calendar) => {
      calendar = value;
    },
    setSchoolExists: (value: boolean) => {
      schoolExists = value;
    },
    setSubscriptionExists: (value: boolean) => {
      subscriptionExists = value;
    },
    setBoundSchool: (value: string) => {
      boundSchool = value;
    },
    setStatementFailure: (value: string) => {
      statementFailure = value;
    },
  };
}
export function verified(
  period: BillingPeriod,
  link: RenewalLink,
): VerifiedPayment {
  return {
    tenantId: scope.tenantId,
    schoolId: scope.schoolId,
    subscriptionId: scope.subscriptionId,
    periodId: period.id,
    effectId: link.effectId,
    amountMinor: period.snapshot.amountMinor,
    currency: period.snapshot.price.currency,
    evidenceRef: 'payment-1',
    providerRef: 'provider-1',
  };
}
