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
  TrialOffer,
} from './billing-period.types';
import { refuse } from './billing-period.types';
import { assertPayment, instant } from './billing-period-policy.helper';
import { freezePeriod } from './billing-period-freeze.helper';
import { BillingPeriodStore } from './billing-period.store';
import { applyVerifiedPayment } from './billing-payment.helper';
import { applyQuotePayment, quoteTrial } from './billing-quote.helper';
import { BillingQuoteStore } from './billing-quote.store';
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
    if (scope.trialEndsAt && scope.trialEndsAt !== scope.firstStartsAt)
      refuse('BILLING_TRIAL_BOUNDARY_MISMATCH');
    return scope;
  }
  async open(
    tenantId: string,
    schoolId: string,
    expectedStart: string,
  ): Promise<BillingPeriod> {
    const scope = await this.scope(tenantId, schoolId);
    const ports = {
      counts: this.counts,
      prices: this.prices,
      numbers: this.numbers,
    };
    const period = await this.db.transaction((sql) =>
      freezePeriod(sql, scope, ports, expectedStart),
    );
    await this.link(scope, period);
    return period;
  }
  /** A school in its trial may pay early; the period still starts at the trial
   * end. Preparing only quotes: paying locks the count and price.
   */
  async openForTrialPayment(
    tenantId: string,
    schoolId: string,
  ): Promise<TrialOffer> {
    const scope = await this.scope(tenantId, schoolId);
    const { trialEndsAt } = scope;
    if (!trialEndsAt) refuse('BILLING_NOT_IN_TRIAL');
    const ports = { counts: this.counts, prices: this.prices };
    return this.db.transaction((sql) =>
      quoteTrial(sql, scope, ports, trialEndsAt),
    );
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
      return payload?.termId && payload.intentId && payload.effectId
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
      await store.lock(false);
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
    const { period, quote } = await this.db.transaction(async (sql) => ({
      period: (await new BillingPeriodStore(sql, scope).periods()).find(
        (p) => p.id === periodId,
      ),
      quote: (await new BillingQuoteStore(sql, scope).all()).find(
        (q) => q.id === periodId,
      ),
    }));
    if (!period && !quote) refuse('BILLING_PERIOD_NOT_FOUND');
    const link = period && (await this.link(scope, period));
    const payment = await this.payments.verify(evidenceRef);
    // A charge made against a quote names the quote's effect, not the intent's.
    if (quote && (!period || payment?.effectId === quote.effectId))
      await applyQuotePayment(
        {
          db: this.db,
          numbers: this.numbers,
          lifecycle: this.lifecycle,
          link: (p) => this.link(scope, p),
        },
        scope,
        quote,
        payment,
      );
    else if (period && link) {
      assertPayment(period, link, payment);
      await applyVerifiedPayment(
        this.db,
        scope,
        this.lifecycle,
        period,
        link,
        payment,
      );
    }
    await this.deliverStanding(scope, false);
  }
  async refreshStanding(tenantId: string, schoolId: string): Promise<void> {
    await this.deliverStanding(await this.scope(tenantId, schoolId), true);
  }
  private async deliverStanding(
    scope: SchoolBillingScope,
    operating: boolean,
  ): Promise<void> {
    const projection = await this.db.transaction(async (sql) => {
      const store = new BillingPeriodStore(sql, scope);
      return projectStanding(store, await store.lock(operating));
    });
    await this.standing.apply(projection);
  }
  /** Existing scheduler calls this for a due school; never creates a second scheduler. */
  async tick(tenantId: string, schoolId: string): Promise<void> {
    const scope = await this.scope(tenantId, schoolId);
    // A refused or failed renewal must not leave the school without a standing.
    try {
      const { latest, due } = await this.db.transaction(async (sql) => {
        const store = new BillingPeriodStore(sql, scope);
        const now = await store.lock();
        const latest = (await store.periods()).at(-1);
        const start = latest?.snapshot.endsAt ?? scope.firstStartsAt;
        return { latest, due: instant(start) <= now ? start : null };
      });
      // A lost renewal response is retried here; a linked period returns at once.
      if (latest) await this.link(scope, latest);
      if (due) await this.open(tenantId, schoolId, due);
    } finally {
      await this.refreshStanding(tenantId, schoolId);
    }
  }
}
