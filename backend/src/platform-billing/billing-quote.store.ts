import type { BillingSql } from './billing-database';
import type {
  BillingQuote,
  SchoolBillingScope,
  TermFigures,
  VerifiedPayment,
} from './billing-period.types';
import { refuse } from './billing-period.types';

/** Trial quotes and the verified charges received against them; append-only. */
export class BillingQuoteStore {
  constructor(
    readonly sql: BillingSql,
    readonly scope: SchoolBillingScope,
  ) {}
  async all(): Promise<BillingQuote[]> {
    const result = await this.sql.query<{
      id: string;
      effect_id: string;
      snapshot: TermFigures;
    }>(
      `SELECT id, effect_id, snapshot FROM public.platform_billing_quotes
       WHERE tenant_id=$1 AND school_id=$2 AND subscription_id=$3 ORDER BY quoted_at, id`,
      [this.scope.tenantId, this.scope.schoolId, this.scope.subscriptionId],
    );
    return result.rows.map((row) => ({
      id: row.id,
      effectId: row.effect_id,
      snapshot: row.snapshot,
    }));
  }
  async insert(figures: TermFigures): Promise<BillingQuote> {
    const allocated = await this.sql.query<{ id: string; effect_id: string }>(
      'SELECT gen_random_uuid() AS id, gen_random_uuid() AS effect_id',
    );
    const { id, effect_id: effectId } = allocated.rows[0];
    await this.sql.query(
      `INSERT INTO public.platform_billing_quotes
       (id, tenant_id, school_id, subscription_id, starts_at, effect_id, snapshot)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)`,
      [
        id,
        this.scope.tenantId,
        this.scope.schoolId,
        this.scope.subscriptionId,
        figures.startsAt,
        effectId,
        JSON.stringify(figures),
      ],
    );
    return { id, effectId, snapshot: figures };
  }
  /** The quote this school already received this charge against, if any. */
  async chargedQuote(providerRef: string): Promise<string | undefined> {
    const result = await this.sql.query<{ quote_id: string }>(
      `SELECT quote_id FROM public.platform_billing_quote_charges
       WHERE tenant_id=$1 AND school_id=$2 AND provider_ref=$3`,
      [this.scope.tenantId, this.scope.schoolId, providerRef],
    );
    return result.rows[0]?.quote_id;
  }
  /** One charge belongs to one quote. A charge another school already holds
   * returns no row here and is refused too.
   */
  async receive(quoteId: string, payment: VerifiedPayment): Promise<void> {
    await this.sql.query(
      `INSERT INTO public.platform_billing_quote_charges
       (tenant_id, school_id, quote_id, provider_ref, evidence_ref, amount_minor, currency)
       VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (provider_ref) DO NOTHING`,
      [
        this.scope.tenantId,
        this.scope.schoolId,
        quoteId,
        payment.providerRef,
        payment.evidenceRef,
        payment.amountMinor,
        payment.currency,
      ],
    );
    if ((await this.chargedQuote(payment.providerRef)) !== quoteId)
      refuse('BILLING_PROVIDER_REF_REUSED');
  }
}
