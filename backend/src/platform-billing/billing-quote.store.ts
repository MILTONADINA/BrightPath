import type { BillingSql } from './billing-database';
import type {
  BillingQuote,
  SchoolBillingScope,
  TermFigures,
  VerifiedPayment,
} from './billing-period.types';
import { refuse } from './billing-period.types';
import type { ChargeIdentity } from './billing-period.types';
import {
  FIGURE_COLUMNS,
  figureValues,
  figuresFromRow,
  placeholders,
} from './billing-columns.helper';
import { refusingReuse } from './billing-charge.helper';

/** Trial quotes and the verified charges received against them; append-only. */
export class BillingQuoteStore {
  constructor(
    readonly sql: BillingSql,
    readonly scope: SchoolBillingScope,
  ) {}
  async all(): Promise<BillingQuote[]> {
    const result = await this.sql.query<Record<string, unknown>>(
      `SELECT id, effect_id, tenant_id, school_id, subscription_id, starts_at, ends_at,
         ${FIGURE_COLUMNS.join(', ')} FROM public.platform_billing_quotes
       WHERE tenant_id=$1 AND school_id=$2 AND subscription_id=$3 ORDER BY quoted_at, id`,
      [this.scope.tenantId, this.scope.schoolId, this.scope.subscriptionId],
    );
    return result.rows.map((row) => ({
      id: String(row.id),
      effectId: String(row.effect_id),
      snapshot: figuresFromRow(row),
    }));
  }
  async insert(figures: TermFigures): Promise<BillingQuote> {
    const allocated = await this.sql.query<{ id: string; effect_id: string }>(
      'SELECT gen_random_uuid() AS id, gen_random_uuid() AS effect_id',
    );
    const { id, effect_id: effectId } = allocated.rows[0];
    await this.sql.query(
      `INSERT INTO public.platform_billing_quotes
       (id, tenant_id, school_id, subscription_id, starts_at, ends_at, effect_id, ${FIGURE_COLUMNS.join(', ')})
       VALUES (${placeholders(1, 7 + FIGURE_COLUMNS.length)})`,
      [
        id,
        this.scope.tenantId,
        this.scope.schoolId,
        this.scope.subscriptionId,
        figures.startsAt,
        figures.endsAt,
        effectId,
        ...figureValues(figures),
      ],
    );
    return { id, effectId, snapshot: figures };
  }
  /** The quote this school already received this charge against, if any. */
  async chargedQuote(charge: ChargeIdentity): Promise<string | undefined> {
    const result = await this.sql.query<{ quote_id: string }>(
      `SELECT quote_id FROM public.platform_billing_quote_charges
       WHERE tenant_id=$1 AND school_id=$2
         AND provider=$3 AND merchant_account_id=$4 AND provider_ref=$5`,
      [
        this.scope.tenantId,
        this.scope.schoolId,
        charge.provider,
        charge.merchantAccountId,
        charge.providerRef,
      ],
    );
    return result.rows[0]?.quote_id;
  }
  /** One charge belongs to one quote of one school, across every tenant. */
  async receive(quoteId: string, payment: VerifiedPayment): Promise<void> {
    await refusingReuse(() =>
      this.sql.query(
        `INSERT INTO public.platform_billing_quote_charges
       (tenant_id, school_id, quote_id, provider, merchant_account_id, provider_ref, evidence_ref, amount_minor, currency)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (tenant_id, provider, merchant_account_id, provider_ref) DO NOTHING`,
        [
          this.scope.tenantId,
          this.scope.schoolId,
          quoteId,
          payment.provider,
          payment.merchantAccountId,
          payment.providerRef,
          payment.evidenceRef,
          payment.amountMinor,
          payment.currency,
        ],
      ),
    );
    if ((await this.chargedQuote(payment)) !== quoteId)
      refuse('BILLING_PROVIDER_REF_REUSED');
  }
}
