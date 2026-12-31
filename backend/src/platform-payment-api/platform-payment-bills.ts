import type { PlatformPaymentExpected } from '../platform-payments/platform-payment-contract';
import type { PlatformPaymentSql } from '../platform-payments/platform-payment-postgres';
import { PostgresPlatformPaymentQuotes } from '../platform-payments/platform-payment-quotes';
import type {
  PlatformBill,
  PlatformPaymentBilling,
  PlatformSchoolReach,
} from './platform-payment-api.ports';

/** One page of payable bills; paying the oldest reveals the next. */
export const PLATFORM_BILL_LIMIT = 100;

/** A school's open platform invoices and the quote its payment starts from. */
export class PostgresPlatformPaymentBills implements PlatformPaymentBilling {
  private readonly quotes: PostgresPlatformPaymentQuotes;

  constructor(private readonly sql: PlatformPaymentSql) {
    this.quotes = new PostgresPlatformPaymentQuotes(sql);
  }

  async bills(reach: PlatformSchoolReach): Promise<PlatformBill[]> {
    const result = await this.sql.query(
      `SELECT s.id AS school_id, s.name AS school_name, i.id AS invoice_id,
         i.invoice_number, i.due_date::text AS due_date, i.currency,
         ((i.total_amount - paid.amount) * 100)::numeric(64,0)::text AS due_minor,
         open.payment_id
       FROM public.schools s
       JOIN public.subscription_invoices i ON i.tenant_id=s.tenant_id
         AND i.status IN ('pending','partial','overdue')
         AND i.currency = CASE upper(s.country) WHEN 'KE' THEN 'KES' ELSE 'USD' END
       CROSS JOIN LATERAL (
         SELECT COALESCE(sum(c.amount),0) AS amount FROM public.subscription_payments c
         WHERE c.tenant_id=i.tenant_id AND c.invoice_id=i.id AND c.status='completed'
       ) paid
       LEFT JOIN LATERAL (
         SELECT q.payment_id FROM public.platform_payment_quotes q
         JOIN public.subscription_payments p ON p.id=q.payment_id AND p.tenant_id=q.tenant_id
         WHERE q.tenant_id=s.tenant_id AND q.school_id=s.id AND q.invoice_id=i.id
           AND p.status='pending'
         LIMIT 1
       ) open ON true
       WHERE s.tenant_id=$1::uuid AND length(s.country)=2
         AND ($2::boolean OR s.organization_id = ANY($3::uuid[]))
         AND i.total_amount > paid.amount
       ORDER BY i.due_date, i.id, s.id
       LIMIT $4`,
      [
        reach.tenantId,
        reach.tenantWide,
        reach.organizationIds,
        PLATFORM_BILL_LIMIT,
      ],
    );
    return result.rows.map((row) => ({
      schoolId: String(row.school_id),
      schoolName: String(row.school_name),
      invoiceId: String(row.invoice_id),
      invoiceNumber: String(row.invoice_number),
      dueDate: String(row.due_date),
      currency: String(row.currency) as PlatformBill['currency'],
      dueMinor: String(row.due_minor),
      paymentId:
        typeof row.payment_id === 'string' ? row.payment_id : null,
    }));
  }

  /** Null when the school is not one of the caller's; nothing is written then. */
  async publishQuote(
    reach: PlatformSchoolReach,
    schoolId: string,
    invoiceId: string,
  ): Promise<string | null> {
    const school = await this.sql.query(
      `SELECT upper(country) AS country FROM public.schools
       WHERE tenant_id=$1::uuid AND id=$2::uuid
         AND ($3::boolean OR organization_id = ANY($4::uuid[]))`,
      [reach.tenantId, schoolId, reach.tenantWide, reach.organizationIds],
    );
    if (!school.rows[0]) return null;
    const bill = { tenantId: reach.tenantId, schoolId, invoiceId };
    const paymentId = await this.quotes.reserve(bill);
    const scope = { tenantId: reach.tenantId, schoolId, paymentId };
    if (await this.quotes.find(scope)) return paymentId;
    // Amount and currency come from the reserved row, never from the caller.
    const reserved = await this.sql.query(
      `SELECT (amount*100)::numeric(64,0)::text AS amount_minor, currency
       FROM public.subscription_payments
       WHERE tenant_id=$1::uuid AND id=$2::uuid AND invoice_id=$3::uuid`,
      [reach.tenantId, paymentId, invoiceId],
    );
    await this.quotes.publish({
      ...scope,
      invoiceId,
      quoteId: `saas:${invoiceId}:${paymentId}`,
      country: String(school.rows[0].country),
      currency: String(
        reserved.rows[0]?.currency,
      ) as PlatformPaymentExpected['currency'],
      amountMinor: String(reserved.rows[0]?.amount_minor),
    });
    return paymentId;
  }
}
