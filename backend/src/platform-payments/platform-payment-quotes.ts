import type {
  PlatformPaymentExpected,
  PlatformPaymentQuotePort,
  PlatformPaymentScope,
} from './platform-payment-contract';
import { refuse, validateExpected } from './platform-payment-helper';
import {
  guardRefusal,
  type PlatformPaymentSql,
} from './platform-payment-postgres';

/** Immutable snapshot of an upstream server quote plus the platform's own SaaS reservation.
 * Pricing/enrolment/period calculation stays with the billing lane, not this store.
 */
export class PostgresPlatformPaymentQuotes implements PlatformPaymentQuotePort {
  constructor(private readonly sql: PlatformPaymentSql) {}

  async publish(expected: PlatformPaymentExpected): Promise<void> {
    validateExpected(expected);
    await this.sql.query(
      `INSERT INTO public.platform_payment_quotes
        (payment_id,tenant_id,school_id,invoice_id,quote_id,country,currency,amount_minor)
       VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5,$6,$7,$8::numeric)
       ON CONFLICT (payment_id) DO NOTHING`,
      [
        expected.paymentId,
        expected.tenantId,
        expected.schoolId,
        expected.invoiceId,
        expected.quoteId,
        expected.country,
        expected.currency,
        expected.amountMinor,
      ],
    );
    const stored = await this.load(expected);
    if (
      Object.keys(expected).some(
        (field) =>
          expected[field as keyof PlatformPaymentExpected] !==
          stored[field as keyof PlatformPaymentExpected],
      )
    )
      refuse('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
  }

  /**
   * The platform's own pending reservation for an invoice. A reservation the
   * school-finance path holds is refused: its request may be in flight.
   */
  async reserve(bill: {
    tenantId: string;
    schoolId: string;
    invoiceId: string;
  }): Promise<string> {
    try {
      const result = await this.sql.query(
        'SELECT public.platform_payment_reserve($1::uuid,$2::uuid,$3::uuid) AS id',
        [bill.tenantId, bill.schoolId, bill.invoiceId],
      );
      return String(result.rows[0].id);
    } catch (error) {
      const code = guardRefusal(error);
      if (code) refuse(code);
      throw error;
    }
  }

  /**
   * The quote a reservation already has, or null. A quote is never replaced, so
   * a caller handed a reused reservation reads it here before publishing.
   */
  async find(scope: {
    tenantId: string;
    schoolId: string;
    paymentId: string;
  }): Promise<PlatformPaymentExpected | null> {
    const result = await this.sql.query(
      `SELECT invoice_id, quote_id, country, currency, amount_minor::text AS amount_minor
       FROM public.platform_payment_quotes
       WHERE tenant_id=$1::uuid AND school_id=$2::uuid AND payment_id=$3::uuid`,
      [scope.tenantId, scope.schoolId, scope.paymentId],
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      tenantId: scope.tenantId,
      schoolId: scope.schoolId,
      paymentId: scope.paymentId,
      invoiceId: String(row.invoice_id),
      quoteId: String(row.quote_id),
      country: String(row.country),
      currency: String(row.currency) as PlatformPaymentExpected['currency'],
      amountMinor: String(row.amount_minor),
    };
  }

  async assertOutstanding(scope: PlatformPaymentScope): Promise<void> {
    const result = await this.sql.query(
      'SELECT public.platform_payment_covered($1::uuid,$2::uuid,$3::uuid) AS covered',
      [scope.tenantId, scope.schoolId, scope.paymentId],
    );
    if (result.rows[0]?.covered !== true)
      refuse('PLATFORM_PAYMENT_QUOTE_STALE');
  }

  async load(scope: PlatformPaymentScope): Promise<PlatformPaymentExpected> {
    const result = await this.sql.query(
      // Only the platform's own reservation, its dispatch marker, or a reference
      // this payment's journal bound.
      `SELECT q.*, NOT COALESCE(
         p.payment_reference IN ('platform-reservation:' || q.payment_id::text,
           'platform-dispatched:' || q.payment_id::text)
         OR EXISTS (SELECT 1 FROM public.platform_payment_journal j
           WHERE j.tenant_id=q.tenant_id AND j.school_id=q.school_id AND j.payment_id=q.payment_id
             AND j.entry->>'kind'='bound' AND j.entry->'binding'->>'providerRef'=p.payment_reference),
         false) AS prompted_elsewhere
       FROM public.platform_payment_quotes q
       JOIN public.schools s ON s.id=q.school_id AND s.tenant_id=q.tenant_id
       JOIN public.subscription_payments p ON p.id=q.payment_id AND p.tenant_id=q.tenant_id AND p.invoice_id=q.invoice_id
       JOIN public.subscription_invoices i ON i.id=q.invoice_id AND i.tenant_id=q.tenant_id
       WHERE q.tenant_id=$1::uuid AND q.school_id=$2::uuid AND q.payment_id=$3::uuid
         AND p.amount*100=q.amount_minor AND p.currency=q.currency AND i.currency=q.currency
         AND p.status='pending' AND i.status IN ('pending','partial','overdue')`,
      [scope.tenantId, scope.schoolId, scope.paymentId],
    );
    if (result.rows.length !== 1) return refuse('PLATFORM_PAYMENT_NOT_FOUND');
    const row = result.rows[0];
    if (row.prompted_elsewhere !== false)
      return refuse('PLATFORM_PAYMENT_ALREADY_PROMPTED');
    if (row.currency !== 'USD' && row.currency !== 'KES')
      return refuse('PLATFORM_PAYMENT_INVALID_QUOTE');
    const expected: PlatformPaymentExpected = {
      paymentId: String(row.payment_id),
      tenantId: String(row.tenant_id),
      schoolId: String(row.school_id),
      invoiceId: String(row.invoice_id),
      quoteId: String(row.quote_id),
      country: String(row.country),
      currency: row.currency,
      amountMinor: String(row.amount_minor),
    };
    validateExpected(expected);
    return expected;
  }
}
