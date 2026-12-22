import type { BillingDatabase } from './billing-database';
import type {
  ActiveStudentCountPort,
  BillingLifecyclePort,
  BillingPaymentPort,
  BillingPricePort,
  BillingScopePort,
  BillingStandingPort,
  InvoiceNumberPort,
} from './billing-period.ports';
import { assertPracticeRuntime } from './billing-period.ports';
import type {
  BillingPeriod,
  RenewalLink,
  SchoolBillingScope,
} from './billing-period.types';
import { refuse } from './billing-period.types';
import {
  amountMinor,
  assertPayment,
  instant,
  nextMonth,
} from './billing-period-policy.helper';
import { BillingPeriodStore } from './billing-period.store';
import { projectStanding } from './billing-standing.helper';

/** Resumable saga: freeze -> existing renewal -> link -> existing reconciliation -> paid -> standing.
 * Each durable step survives a lost response; no provider call runs inside a DB lock.
 */
export class BillingPeriodService {
  constructor(
    runtime: string,
    private readonly db: BillingDatabase,
    private readonly scopes: BillingScopePort,
    private readonly counts: ActiveStudentCountPort,
    private readonly prices: BillingPricePort,
    private readonly numbers: InvoiceNumberPort,
    private readonly lifecycle: BillingLifecyclePort,
    private readonly payments: BillingPaymentPort,
    private readonly standing: BillingStandingPort,
  ) {
    assertPracticeRuntime(runtime);
  }

  private async scope(
    tenantId: string,
    schoolId: string,
  ): Promise<SchoolBillingScope> {
    const scope = await this.scopes.resolve(tenantId, schoolId);
    if (scope.tenantId !== tenantId || scope.schoolId !== schoolId)
      refuse('BILLING_SCOPE_MISMATCH');
    return scope;
  }
  async open(
    tenantId: string,
    schoolId: string,
    expectedStart: string,
  ): Promise<BillingPeriod> {
    const scope = await this.scope(tenantId, schoolId);
    const period = await this.db.transaction(async (sql) => {
      const store = new BillingPeriodStore(sql, scope);
      const now = await store.lock();
      const periods = await store.periods();
      const existing = periods.find(
        (p) => p.snapshot.startsAt === expectedStart,
      );
      if (existing) return existing;
      const previous = periods.at(-1);
      if (expectedStart !== (previous?.snapshot.endsAt ?? scope.firstStartsAt))
        refuse('BILLING_PERIOD_NOT_NEXT');
      if (instant(expectedStart) > now) refuse('BILLING_PERIOD_NOT_DUE');
      if (
        previous &&
        !(await store.events()).some(
          (e) => e.period_id === previous.id && e.kind === 'renewal_linked',
        )
      )
        refuse('BILLING_PREVIOUS_RENEWAL_PENDING');
      const price = await this.prices.at(scope.country, expectedStart);
      if (price.country !== scope.country) refuse('BILLING_COUNTRY_MISMATCH');
      const learners = await this.counts.count(scope, expectedStart);
      const amount = amountMinor(price, learners, expectedStart);
      const calendar =
        price.cadence === 'term'
          ? await store.calendar(expectedStart, now)
          : null;
      const allocated = await sql.query<{ id: string }>(
        'SELECT gen_random_uuid() AS id',
      );
      const id = allocated.rows[0].id;
      const invoice = await this.numbers.reserve(id);
      if (!invoice.number || !invoice.practiceOnly)
        refuse('BILLING_LEGAL_SERIES_UNAPPROVED');
      const terms = await sql.query<{ term_no: number }>(
        `SELECT COALESCE(MAX(term_no),0)+1 AS term_no FROM public.subscription_terms
         WHERE tenant_id=$1 AND subscription_id=$2`,
        [tenantId, scope.subscriptionId],
      );
      const frozen: BillingPeriod = {
        id,
        snapshot: {
          scope,
          price,
          learners,
          startsAt: expectedStart,
          endsAt: calendar?.endsAt ?? nextMonth(expectedStart),
          calendarVersion: calendar?.version ?? null,
          amountMinor: amount,
          invoiceNumber: invoice.number,
          practiceOnly: invoice.practiceOnly,
          termNo: terms.rows[0].term_no,
        },
      };
      await store.insert(frozen);
      return frozen;
    });
    await this.link(scope, period);
    return period;
  }
  private async link(
    scope: SchoolBillingScope,
    period: BillingPeriod,
  ): Promise<RenewalLink> {
    const linked = await this.db.transaction(async (sql) => {
      const events = await new BillingPeriodStore(sql, scope).events();
      const payload = events.find(
        (e) => e.period_id === period.id && e.kind === 'renewal_linked',
      )?.payload;
      return payload
        ? {
            termId: payload.termId,
            intentId: payload.intentId,
            effectId: payload.effectId,
          }
        : null;
    });
    if (linked) return linked;
    const link = await this.lifecycle.renew(period);
    await this.db.transaction(async (sql) => {
      const store = new BillingPeriodStore(sql, scope);
      await store.lock();
      await store.event(period.id, 'renewal_linked', link);
    });
    return link;
  }
  async verifiedPayment(
    tenantId: string,
    schoolId: string,
    periodId: string,
    evidenceRef: string,
  ): Promise<void> {
    const scope = await this.scope(tenantId, schoolId);
    const period = await this.db.transaction(async (sql) =>
      (await new BillingPeriodStore(sql, scope).periods()).find(
        (p) => p.id === periodId,
      ),
    );
    if (!period) refuse('BILLING_PERIOD_NOT_FOUND');
    const link = await this.link(scope, period);
    const payment = await this.payments.verify(evidenceRef);
    assertPayment(period, link, payment);
    await this.lifecycle.reconcile(period, link, payment);
    await this.db.transaction(async (sql) => {
      const store = new BillingPeriodStore(sql, scope);
      await store.lock();
      await store.event(period.id, 'paid', {
        evidenceRef: payment.evidenceRef,
        providerRef: payment.providerRef,
      });
    });
    await this.refreshStanding(tenantId, schoolId);
  }
  async refreshStanding(tenantId: string, schoolId: string): Promise<void> {
    const scope = await this.scope(tenantId, schoolId);
    const projection = await this.db.transaction(async (sql) => {
      const store = new BillingPeriodStore(sql, scope);
      return projectStanding(store, await store.lock());
    });
    await this.standing.apply(projection);
  }
  /** Existing scheduler calls this for a due school; never creates a second scheduler. */
  async tick(tenantId: string, schoolId: string): Promise<void> {
    const scope = await this.scope(tenantId, schoolId);
    const due = await this.db.transaction(async (sql) => {
      const store = new BillingPeriodStore(sql, scope);
      const now = await store.lock();
      const periods = await store.periods();
      const start = periods.at(-1)?.snapshot.endsAt ?? scope.firstStartsAt;
      return instant(start) <= now ? start : null;
    });
    if (due) await this.open(tenantId, schoolId, due);
    await this.refreshStanding(tenantId, schoolId);
  }
}
