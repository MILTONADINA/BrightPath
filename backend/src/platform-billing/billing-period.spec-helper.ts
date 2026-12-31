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
  TermFigures,
} from './billing-period.types';
import {
  EVENT_COLUMNS,
  FIGURE_COLUMNS,
  PERIOD_COLUMNS,
  eventValues,
  factsFromRow,
  figureValues,
  figuresFromRow,
  periodValues,
  snapshotFromRow,
  type EventFacts,
} from './billing-columns.helper';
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
const rowOf = (
  id: string,
  figures: TermFigures,
  columns: readonly string[],
  values: unknown[],
): Record<string, unknown> => ({
  id,
  tenant_id: figures.scope.tenantId,
  school_id: figures.scope.schoolId,
  subscription_id: figures.scope.subscriptionId,
  starts_at: figures.startsAt,
  ends_at: figures.endsAt,
  ...boundRow(values, 0, columns, {}),
});

/** The row an INSERT bound, its figures starting at `from`. */
const boundRow = (
  values: readonly unknown[],
  from: number,
  columns: readonly string[],
  over: Record<string, unknown>,
): Record<string, unknown> => ({
  ...Object.fromEntries(columns.map((c, i) => [c, values[from + i]])),
  ...over,
});

export function fixture() {
  const periods: BillingPeriod[] = [];
  const events: {
    period_id: string;
    kind: string;
    payload: EventFacts;
    revision: number;
  }[] = [];
  let now = new Date(scope.firstStartsAt);
  let revision = 0;
  let schoolExists = true;
  let subscriptionExists = true;
  let boundSubscription = scope.subscriptionId;
  let calendar: { ends_at: Date; version: string } | null = null;
  let statementFailure = '';
  const queries: { text: string; values: readonly unknown[] }[] = [];
  const transactions: string[][] = [];
  const excess: { period_id: string; provider_ref: string }[] = [];
  const quotes: { id: string; effect_id: string; snapshot: PeriodSnapshot }[] =
    [];
  const quoteCharges: { quote_id: string; provider_ref: string }[] = [];
  const terms: { starts_at: Date; ends_at: Date; version: string }[] = [];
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
      else if (text.includes('SELECT subscription_id FROM'))
        rows = [{ subscription_id: boundSubscription }];
      else if (text.includes('clock_timestamp')) rows = [{ now }];
      else if (
        text.includes('SELECT id, tenant_id') &&
        text.includes('FROM public.platform_billing_periods')
      )
        rows = periods.map((p) =>
          rowOf(p.id, p.snapshot, PERIOD_COLUMNS, periodValues(p.snapshot)),
        );
      else if (text.includes('AS term_end'))
        rows = subscriptionExists ? [subscription] : [];
      else if (text.includes('AS renewal_term_no'))
        rows = [{ renewal_term_no: 1 }];
      else if (text.includes('AS used_period_id'))
        rows = excess
          .filter((e) => e.provider_ref === values[4])
          .map((e) => ({ used_period_id: e.period_id }));
      else if (
        text.includes('INSERT INTO public.platform_billing_excess_charges')
      ) {
        const period_id = String(values[2]);
        const provider_ref = String(values[5]);
        if (
          !excess.some(
            (e) => e.period_id === period_id && e.provider_ref === provider_ref,
          )
        )
          excess.push({ period_id, provider_ref });
      } else if (text.includes('SELECT ends_at'))
        rows = calendar ? [calendar] : [];
      else if (text.includes('SELECT starts_at, ends_at'))
        rows = terms.filter(
          (t) =>
            t.starts_at <= new Date(String(values[1])) &&
            t.ends_at > new Date(String(values[1])),
        );
      else if (text.includes('AS effect_id'))
        rows = [
          {
            id: `66666666-6666-4666-8666-${String(quotes.length + 1).padStart(12, '0')}`,
            effect_id: `quote-effect-${quotes.length + 1}`,
          },
        ];
      else if (text.includes('INSERT INTO public.platform_billing_quotes'))
        quotes.push({
          id: String(values[0]),
          effect_id: String(values[6]),
          snapshot: figuresFromRow(
            boundRow(values, 7, FIGURE_COLUMNS, {
              tenant_id: values[1],
              school_id: values[2],
              subscription_id: values[3],
              starts_at: values[4],
              ends_at: values[5],
            }),
          ) as PeriodSnapshot,
        });
      else if (text.includes('SELECT id, effect_id'))
        rows = quotes.map((q) => ({
          ...rowOf(q.id, q.snapshot, FIGURE_COLUMNS, figureValues(q.snapshot)),
          effect_id: q.effect_id,
        }));
      else if (
        text.includes('INSERT INTO public.platform_billing_quote_charges')
      ) {
        const quote_id = String(values[2]);
        const provider_ref = String(values[5]);
        if (!quoteCharges.some((c) => c.provider_ref === provider_ref))
          quoteCharges.push({ quote_id, provider_ref });
      } else if (text.includes('SELECT quote_id'))
        rows = quoteCharges.filter((c) => c.provider_ref === values[4]);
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
          snapshot: snapshotFromRow(
            boundRow(values, 6, PERIOD_COLUMNS, {
              tenant_id: values[1],
              school_id: values[2],
              subscription_id: values[3],
              starts_at: values[4],
              ends_at: values[5],
            }),
          ),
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
            payload: factsFromRow(boundRow(values, 4, EVENT_COLUMNS, {})),
            revision: events.length + 1,
          });
      } else if (text.includes('SELECT period_id'))
        rows = events.map((e) => ({
          period_id: e.period_id,
          kind: e.kind,
          revision: e.revision,
          ...boundRow(eventValues(e.payload), 0, EVENT_COLUMNS, {}),
        }));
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
    quotes,
    quoteCharges,
    publishTerm: (startsAt: string, endsAt: string, version = 'terms-v1') => {
      terms.push({
        starts_at: new Date(startsAt),
        ends_at: new Date(endsAt),
        version,
      });
    },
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
    setBoundSubscription: (value: string) => {
      boundSubscription = value;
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
    provider: 'practice',
    merchantAccountId: 'merchant-1',
    providerRef: 'provider-1',
  };
}
/** The evidence a provider holds for a charge made against a trial quote. */
export function verifiedQuote(
  quote: {
    id: string;
    effectId?: string;
    snapshot: Pick<PeriodSnapshot, 'amountMinor' | 'price'>;
  },
  over: Partial<VerifiedPayment> = {},
): VerifiedPayment {
  return {
    tenantId: scope.tenantId,
    schoolId: scope.schoolId,
    subscriptionId: scope.subscriptionId,
    periodId: quote.id,
    effectId: String(quote.effectId),
    amountMinor: quote.snapshot.amountMinor,
    currency: quote.snapshot.price.currency,
    evidenceRef: 'payment-1',
    provider: 'practice',
    merchantAccountId: 'merchant-1',
    providerRef: 'provider-1',
    ...over,
  };
}
