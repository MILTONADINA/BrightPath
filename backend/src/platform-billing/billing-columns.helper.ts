// The typed columns of periods, quotes and period events, and the one mapping
// between them and the figures the billing code works with.
import type { PeriodSnapshot, TermFigures } from './billing-period.types';

type Row = Record<string, unknown>;

export const FIGURE_COLUMNS = [
  'country',
  'first_starts_at',
  'plan_version',
  'trial_ends_at',
  'price_version',
  'region_version',
  'region',
  'price_country',
  'cadence',
  'currency',
  'rate_minor',
  'minimum_minor',
  'price_effective_at',
  'tax_status',
  'learner_count',
  'learner_cutoff',
  'learner_source_version',
  'learner_evidence_ref',
  'learner_counted_at',
  'calendar_version',
  'amount_minor',
  'proration_term_starts_at',
  'proration_billed_days',
  'proration_term_days',
  'proration_term_amount_minor',
] as const;

export const PERIOD_COLUMNS = [
  ...FIGURE_COLUMNS,
  'invoice_number',
  'practice_only',
  'term_no',
] as const;

/** `$from, $from+1, …` for `count` bound values. */
export const placeholders = (from: number, count: number): string =>
  Array.from({ length: count }, (_, i) => `$${from + i}`).join(',');

/** The values of FIGURE_COLUMNS, in order. */
export function figureValues(f: TermFigures): unknown[] {
  const { scope, price, learners, proration } = f;
  return [
    scope.country,
    scope.firstStartsAt,
    scope.planVersion,
    scope.trialEndsAt ?? null,
    price.version,
    price.regionVersion,
    price.region,
    price.country,
    price.cadence,
    price.currency,
    price.rateMinor,
    price.minimumMinor,
    price.effectiveAt,
    price.tax.status,
    learners.count,
    learners.cutoff,
    learners.sourceVersion,
    learners.evidenceRef,
    learners.countedAt ?? null,
    f.calendarVersion,
    f.amountMinor,
    proration?.termStartsAt ?? null,
    proration?.billedDays ?? null,
    proration?.termDays ?? null,
    proration?.termAmountMinor ?? null,
  ];
}

export const periodValues = (s: PeriodSnapshot): unknown[] => [
  ...figureValues(s),
  s.invoiceNumber,
  s.practiceOnly,
  s.termNo,
];

const iso = (value: unknown): string =>
  new Date(value as string | Date).toISOString();
const text = (value: unknown): string => String(value);
const bpchar = (value: unknown): string => String(value).trim();

/** A row holding the scope columns, starts_at, ends_at and FIGURE_COLUMNS. */
export function figuresFromRow(row: Row): TermFigures {
  return {
    scope: {
      tenantId: text(row.tenant_id),
      schoolId: text(row.school_id),
      subscriptionId: text(row.subscription_id),
      country: bpchar(row.country),
      firstStartsAt: iso(row.first_starts_at),
      planVersion: text(row.plan_version),
      ...(row.trial_ends_at ? { trialEndsAt: iso(row.trial_ends_at) } : {}),
    },
    price: {
      version: text(row.price_version),
      regionVersion: text(row.region_version),
      region: text(row.region),
      country: bpchar(row.price_country),
      cadence: row.cadence as 'term' | 'month',
      currency: text(row.currency),
      rateMinor: text(row.rate_minor),
      minimumMinor: text(row.minimum_minor),
      effectiveAt: iso(row.price_effective_at),
      tax: { status: 'undetermined', rate: null },
    },
    learners: {
      count: Number(row.learner_count),
      cutoff: iso(row.learner_cutoff),
      sourceVersion: text(row.learner_source_version),
      evidenceRef: text(row.learner_evidence_ref),
      ...(row.learner_counted_at
        ? { countedAt: iso(row.learner_counted_at) }
        : {}),
    },
    startsAt: iso(row.starts_at),
    endsAt: iso(row.ends_at),
    calendarVersion:
      row.calendar_version == null ? null : text(row.calendar_version),
    amountMinor: text(row.amount_minor),
    ...(row.proration_term_starts_at
      ? {
          proration: {
            termStartsAt: iso(row.proration_term_starts_at),
            billedDays: Number(row.proration_billed_days),
            termDays: Number(row.proration_term_days),
            termAmountMinor: text(row.proration_term_amount_minor),
          },
        }
      : {}),
  };
}

export const snapshotFromRow = (row: Row): PeriodSnapshot => ({
  ...figuresFromRow(row),
  invoiceNumber: text(row.invoice_number),
  practiceOnly: Boolean(row.practice_only),
  termNo: Number(row.term_no),
});

/** Event fact name to its column; a fact with no column is not stored. */
const EVENT_FACTS = {
  invoiceNumber: 'invoice_number',
  termId: 'term_id',
  intentId: 'intent_id',
  effectId: 'effect_id',
  provider: 'provider',
  merchantAccountId: 'merchant_account_id',
  providerRef: 'provider_ref',
  evidenceRef: 'evidence_ref',
  canonicalRef: 'canonical_ref',
  endsTrialLapse: 'ends_trial_lapse',
  channel: 'channel',
  email: 'email',
  dueAt: 'due_at',
  effectiveAt: 'effective_at',
  exportAllowed: 'export_allowed',
} as const;

export type EventFacts = Partial<
  Record<Exclude<keyof typeof EVENT_FACTS, 'exportAllowed'>, string> & {
    exportAllowed: boolean;
  }
>;

export const EVENT_COLUMNS: readonly string[] = Object.values(EVENT_FACTS);

export const eventValues = (facts: EventFacts): unknown[] =>
  Object.keys(EVENT_FACTS).map((name) => (facts as Row)[name] ?? null);

export function factsFromRow(row: Row): EventFacts {
  const facts: Row = {};
  for (const [name, column] of Object.entries(EVENT_FACTS)) {
    const value = row[column];
    if (value === null || value === undefined) continue;
    facts[name] =
      column === 'due_at' || column === 'effective_at' ? iso(value) : value;
  }
  return facts as EventFacts;
}
