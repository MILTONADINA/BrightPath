import type { BillingSql } from './billing-database';
import type { BillingPeriod, SchoolBillingScope } from './billing-period.types';
import { refuse } from './billing-period.types';

export class BillingPeriodStore {
  constructor(
    readonly sql: BillingSql,
    readonly scope: SchoolBillingScope,
  ) {}
  async lock(): Promise<Date> {
    const result = await this.sql.query<{ id: string }>(
      'SELECT id FROM public.tenant_subscription WHERE tenant_id=$1 AND id=$2 FOR UPDATE',
      [this.scope.tenantId, this.scope.subscriptionId],
    );
    if (!result.rows.length) refuse('BILLING_SUBSCRIPTION_NOT_FOUND');
    const school = await this.sql.query<{ id: string }>(
      `SELECT id FROM public.organizations WHERE tenant_id=$1 AND id=$2
       AND type='school' AND is_active=true AND archived_at IS NULL`,
      [this.scope.tenantId, this.scope.schoolId],
    );
    if (!school.rows.length) refuse('BILLING_SCHOOL_NOT_FOUND');
    await this.sql.query(
      `INSERT INTO public.platform_billing_accounts (tenant_id,school_id,subscription_id)
       VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
      [this.scope.tenantId, this.scope.schoolId, this.scope.subscriptionId],
    );
    const account = await this.sql.query<{ school_id: string }>(
      `SELECT school_id FROM public.platform_billing_accounts
       WHERE tenant_id=$1 AND subscription_id=$2`,
      [this.scope.tenantId, this.scope.subscriptionId],
    );
    if (account.rows[0]?.school_id !== this.scope.schoolId)
      refuse('BILLING_SCHOOL_SUBSCRIPTION_CONFLICT');
    const clock = await this.sql.query<{ now: Date }>(
      'SELECT clock_timestamp() AS now',
    );
    return clock.rows[0].now;
  }
  async periods(): Promise<BillingPeriod[]> {
    return (
      await this.sql.query<BillingPeriod>(
        `SELECT id, snapshot FROM public.platform_billing_periods
       WHERE tenant_id=$1 AND school_id=$2 AND subscription_id=$3 ORDER BY starts_at`,
        [this.scope.tenantId, this.scope.schoolId, this.scope.subscriptionId],
      )
    ).rows;
  }
  async calendar(
    startsAt: string,
    now: Date,
  ): Promise<{ endsAt: string; version: string }> {
    const result = await this.sql.query<{ ends_at: Date; version: string }>(
      `SELECT ends_at, version FROM public.billing_term_calendars
       WHERE country=$1 AND starts_at=$2 AND published_at <= $3
       ORDER BY published_at DESC, version DESC LIMIT 1`,
      [this.scope.country, startsAt, now],
    );
    const row = result.rows[0];
    if (!row) refuse('BILLING_TERM_CALENDAR_UNPUBLISHED');
    return { endsAt: row.ends_at.toISOString(), version: row.version };
  }
  async insert(period: BillingPeriod): Promise<void> {
    const s = period.snapshot;
    await this.sql.query(
      `INSERT INTO public.platform_billing_periods
       (id, tenant_id, school_id, subscription_id, starts_at, ends_at, snapshot)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)`,
      [
        period.id,
        this.scope.tenantId,
        this.scope.schoolId,
        this.scope.subscriptionId,
        s.startsAt,
        s.endsAt,
        JSON.stringify(s),
      ],
    );
    await this.event(period.id, 'opened', { invoiceNumber: s.invoiceNumber });
  }
  async event(periodId: string, kind: string, payload: object): Promise<void> {
    await this.sql.query(
      `INSERT INTO public.platform_billing_period_events (tenant_id, school_id, period_id, kind, payload)
       VALUES ($1,$2,$3,$4,$5::jsonb) ON CONFLICT (period_id, kind) DO NOTHING`,
      [
        this.scope.tenantId,
        this.scope.schoolId,
        periodId,
        kind,
        JSON.stringify(payload),
      ],
    );
  }
  async events(): Promise<
    {
      period_id: string;
      kind: string;
      payload: Record<string, string>;
      revision: number;
    }[]
  > {
    return (
      await this.sql.query<{
        period_id: string;
        kind: string;
        payload: Record<string, string>;
        revision: number;
      }>(
        `SELECT period_id, kind, payload, revision FROM public.platform_billing_period_events
       WHERE tenant_id=$1 AND school_id=$2 ORDER BY revision`,
        [this.scope.tenantId, this.scope.schoolId],
      )
    ).rows;
  }
}
