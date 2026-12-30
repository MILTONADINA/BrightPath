import type { BillingSql } from './billing-database';
import type {
  BillingPeriod,
  ChargeIdentity,
  SchoolBillingScope,
  VerifiedPayment,
} from './billing-period.types';
import { refuse } from './billing-period.types';
import {
  EVENT_COLUMNS,
  PERIOD_COLUMNS,
  eventValues,
  factsFromRow,
  periodValues,
  placeholders,
  snapshotFromRow,
  type EventFacts,
} from './billing-columns.helper';
import { refusingReuse } from './billing-charge.helper';
import { currentVersionTerm } from './billing-calendar.helper';

export class BillingPeriodStore {
  constructor(
    readonly sql: BillingSql,
    readonly scope: SchoolBillingScope,
  ) {}
  /** `operating` is false only where money already taken has to be recorded:
   * the school must still belong to the tenant, but may have left operation.
   */
  async lock(operating = true): Promise<Date> {
    const result = await this.sql.query<{ id: string }>(
      'SELECT id FROM public.tenant_subscription WHERE tenant_id=$1 AND id=$2 FOR UPDATE',
      [this.scope.tenantId, this.scope.subscriptionId],
    );
    if (!result.rows.length) refuse('BILLING_SUBSCRIPTION_NOT_FOUND');
    const school = await this.sql.query<{ id: string }>(
      `SELECT id FROM public.organizations WHERE tenant_id=$1 AND id=$2
       AND type='school'${operating ? ' AND is_active=true AND archived_at IS NULL' : ''}`,
      [this.scope.tenantId, this.scope.schoolId],
    );
    if (!school.rows.length) refuse('BILLING_SCHOOL_NOT_FOUND');
    await this.sql.query(
      `INSERT INTO public.platform_billing_accounts (tenant_id,school_id,subscription_id)
       VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
      [this.scope.tenantId, this.scope.schoolId, this.scope.subscriptionId],
    );
    // PBR-3: one account for each school; a school keeps its subscription.
    const account = await this.sql.query<{ subscription_id: string }>(
      `SELECT subscription_id FROM public.platform_billing_accounts
       WHERE tenant_id=$1 AND school_id=$2`,
      [this.scope.tenantId, this.scope.schoolId],
    );
    if (account.rows[0]?.subscription_id !== this.scope.subscriptionId)
      refuse('BILLING_SCHOOL_SUBSCRIPTION_CONFLICT');
    const clock = await this.sql.query<{ now: Date }>(
      'SELECT clock_timestamp() AS now',
    );
    return clock.rows[0].now;
  }
  async periods(): Promise<BillingPeriod[]> {
    const result = await this.sql.query<Record<string, unknown>>(
      `SELECT id, tenant_id, school_id, subscription_id, starts_at, ends_at,
         ${PERIOD_COLUMNS.join(', ')} FROM public.platform_billing_periods
       WHERE tenant_id=$1 AND school_id=$2 AND subscription_id=$3 ORDER BY starts_at`,
      [this.scope.tenantId, this.scope.schoolId, this.scope.subscriptionId],
    );
    return result.rows.map((row) => ({
      id: String(row.id),
      snapshot: snapshotFromRow(row),
    }));
  }
  /** The persisted facts canonical renewal (feature 93) judges a next term by,
   * on this school's own term chain (PBR-3, as `schoolChainEnd` reads it).
   */
  async renewalFacts(): Promise<{
    status: string;
    cancel_at_period_end: boolean | null;
    current_period_end: Date | null;
    term_end: Date | null;
  }> {
    const result = await this.sql.query<{
      status: string;
      cancel_at_period_end: boolean | null;
      current_period_end: Date | null;
      term_end: Date | null;
    }>(
      `SELECT s.status, s.cancel_at_period_end,
         CASE WHEN EXISTS (
           SELECT 1 FROM public.subscription_terms t
           JOIN public.platform_billing_periods p
             ON p.tenant_id=t.tenant_id AND p.id=t.intent_id
           WHERE t.tenant_id=s.tenant_id AND t.subscription_id=s.id AND p.school_id<>$3
         ) THEN NULL ELSE s.current_period_end END AS current_period_end,
         (SELECT t.ends_at FROM public.subscription_terms t
          WHERE t.tenant_id=s.tenant_id AND t.subscription_id=s.id
            AND NOT EXISTS (
              SELECT 1 FROM public.platform_billing_periods p
              WHERE p.tenant_id=t.tenant_id AND p.id=t.intent_id AND p.school_id<>$3)
          ORDER BY t.term_no DESC LIMIT 1) AS term_end
       FROM public.tenant_subscription s WHERE s.tenant_id=$1 AND s.id=$2`,
      [this.scope.tenantId, this.scope.subscriptionId, this.scope.schoolId],
    );
    const facts = result.rows[0];
    if (!facts) refuse('BILLING_SUBSCRIPTION_NOT_FOUND');
    return facts;
  }
  /** PBR-3: whether another school of the tenant already holds this charge.
   * Another tenant's hold is refused by the database, which names nobody.
   */
  async heldByAnotherSchool(charge: ChargeIdentity): Promise<boolean> {
    const result = await this.sql.query<{ held: number }>(
      `SELECT 1 AS held FROM public.platform_billing_period_events
       WHERE tenant_id=$1 AND school_id<>$2 AND kind='paid'
         AND provider=$3 AND merchant_account_id=$4 AND provider_ref=$5
       UNION ALL SELECT 1 FROM public.platform_billing_excess_charges
       WHERE tenant_id=$1 AND school_id<>$2
         AND provider=$3 AND merchant_account_id=$4 AND provider_ref=$5
       UNION ALL SELECT 1 FROM public.platform_billing_quote_charges
       WHERE tenant_id=$1 AND school_id<>$2
         AND provider=$3 AND merchant_account_id=$4 AND provider_ref=$5`,
      [
        this.scope.tenantId,
        this.scope.schoolId,
        charge.provider,
        charge.merchantAccountId,
        charge.providerRef,
      ],
    );
    return result.rows.length > 0;
  }
  /** Periods of this school for which this charge is already kept as excess. */
  async excessPeriods(charge: ChargeIdentity): Promise<string[]> {
    return (
      await this.sql.query<{ used_period_id: string }>(
        `SELECT period_id AS used_period_id FROM public.platform_billing_excess_charges
       WHERE tenant_id=$1 AND school_id=$2
         AND provider=$3 AND merchant_account_id=$4 AND provider_ref=$5`,
        [
          this.scope.tenantId,
          this.scope.schoolId,
          charge.provider,
          charge.merchantAccountId,
          charge.providerRef,
        ],
      )
    ).rows.map((row) => row.used_period_id);
  }
  async recordExcess(
    periodId: string,
    payment: VerifiedPayment,
  ): Promise<void> {
    await refusingReuse(() =>
      this.sql.query(
        `INSERT INTO public.platform_billing_excess_charges
       (tenant_id, school_id, period_id, provider, merchant_account_id, provider_ref, evidence_ref, amount_minor, currency)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (tenant_id, school_id, period_id, provider, merchant_account_id, provider_ref) DO NOTHING`,
        [
          this.scope.tenantId,
          this.scope.schoolId,
          periodId,
          payment.provider,
          payment.merchantAccountId,
          payment.providerRef,
          payment.evidenceRef,
          payment.amountMinor,
          payment.currency,
        ],
      ),
    );
  }
  async calendar(
    startsAt: string,
    now: Date,
  ): Promise<{ endsAt: string; version: string }> {
    const result = await this.sql.query<{ ends_at: Date; version: string }>(
      `SELECT ends_at, version FROM public.billing_term_calendars
       WHERE country=$1 AND starts_at=$2 AND ${currentVersionTerm}`,
      [this.scope.country, startsAt, now],
    );
    const row = result.rows[0];
    if (!row) refuse('BILLING_TERM_CALENDAR_UNPUBLISHED');
    return { endsAt: row.ends_at.toISOString(), version: row.version };
  }
  /** The current term of the school's country that `instant` falls inside. */
  async termContaining(
    instant: string,
    now: Date,
  ): Promise<{ startsAt: string; endsAt: string; version: string }> {
    const result = await this.sql.query<{
      starts_at: Date;
      ends_at: Date;
      version: string;
    }>(
      `SELECT starts_at, ends_at, version FROM public.billing_term_calendars
       WHERE country=$1 AND starts_at <= $2 AND ends_at > $2 AND ${currentVersionTerm}`,
      [this.scope.country, instant, now],
    );
    const row = result.rows[0];
    if (!row) refuse('BILLING_TERM_CALENDAR_UNPUBLISHED');
    return {
      startsAt: row.starts_at.toISOString(),
      endsAt: row.ends_at.toISOString(),
      version: row.version,
    };
  }
  async insert(period: BillingPeriod): Promise<void> {
    const s = period.snapshot;
    // The scope columns are this store's own, so the figures must be its too.
    if (
      s.scope.tenantId !== this.scope.tenantId ||
      s.scope.schoolId !== this.scope.schoolId ||
      s.scope.subscriptionId !== this.scope.subscriptionId
    )
      refuse('BILLING_SCOPE_MISMATCH');
    await this.sql.query(
      `INSERT INTO public.platform_billing_periods
       (id, tenant_id, school_id, subscription_id, starts_at, ends_at, ${PERIOD_COLUMNS.join(', ')})
       VALUES (${placeholders(1, 6 + PERIOD_COLUMNS.length)})`,
      [
        period.id,
        this.scope.tenantId,
        this.scope.schoolId,
        this.scope.subscriptionId,
        s.startsAt,
        s.endsAt,
        ...periodValues(s),
      ],
    );
    await this.event(period.id, 'opened', { invoiceNumber: s.invoiceNumber });
  }
  async event(
    periodId: string,
    kind: string,
    facts: EventFacts,
  ): Promise<void> {
    await refusingReuse(() =>
      this.sql.query(
        `INSERT INTO public.platform_billing_period_events
       (tenant_id, school_id, period_id, kind, ${EVENT_COLUMNS.join(', ')})
       VALUES (${placeholders(1, 4 + EVENT_COLUMNS.length)})
       ON CONFLICT (period_id, kind) DO NOTHING`,
        [
          this.scope.tenantId,
          this.scope.schoolId,
          periodId,
          kind,
          ...eventValues(facts),
        ],
      ),
    );
  }
  async events(): Promise<
    {
      period_id: string;
      kind: string;
      payload: EventFacts;
      revision: number;
    }[]
  > {
    const result = await this.sql.query<
      Record<string, unknown> & {
        period_id: string;
        kind: string;
        revision: number;
      }
    >(
      `SELECT period_id, kind, revision, ${EVENT_COLUMNS.join(', ')}
       FROM public.platform_billing_period_events
       WHERE tenant_id=$1 AND school_id=$2 ORDER BY revision`,
      [this.scope.tenantId, this.scope.schoolId],
    );
    return result.rows.map((row) => ({
      period_id: row.period_id,
      kind: row.kind,
      revision: row.revision,
      payload: factsFromRow(row),
    }));
  }
}
