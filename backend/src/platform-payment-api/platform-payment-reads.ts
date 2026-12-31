import type { PlatformPaymentJournalEntry } from '../platform-payments/platform-payment-ledger';
import { journalEntry } from '../platform-payments/platform-payment-journal-row';
import type { PlatformPaymentSql } from '../platform-payments/platform-payment-postgres';
import type {
  PlatformPaymentAttention,
  PlatformPaymentReads,
  PlatformSchoolQuote,
  PlatformSchoolReach,
} from './platform-payment-api.ports';

/** More entries than this per listed payment is a fault, never a short page. */
export const JOURNAL_ENTRIES_PER_PAYMENT = 100;

export class PostgresPlatformPaymentReads implements PlatformPaymentReads {
  constructor(private readonly sql: PlatformPaymentSql) {}

  async schoolQuote(
    reach: PlatformSchoolReach,
    paymentId: string,
  ): Promise<PlatformSchoolQuote | null> {
    const result = await this.sql.query(
      `SELECT q.school_id, q.country, q.currency, q.amount_minor::text AS amount_minor
       FROM public.platform_payment_quotes q
       JOIN public.schools s ON s.id=q.school_id AND s.tenant_id=q.tenant_id
       WHERE q.tenant_id=$1::uuid AND q.payment_id=$2::uuid
         AND ($3::boolean OR s.organization_id = ANY($4::uuid[]))`,
      [reach.tenantId, paymentId, reach.tenantWide, reach.organizationIds],
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      schoolId: String(row.school_id),
      country: String(row.country),
      currency: String(row.currency) as PlatformSchoolQuote['currency'],
      amountMinor: String(row.amount_minor),
    };
  }

  /**
   * CONTROL_PLANE: crosses tenants by design and is reached only behind a live
   * platform-operator grant. Keyed on the immutable reservation entry, so the
   * page boundary never moves.
   */
  async attention(
    after: string | undefined,
    limit: number,
  ): Promise<PlatformPaymentAttention[]> {
    const result = await this.sql.query(
      `SELECT r.payment_id, r.tenant_id, r.school_id
       FROM public.platform_payment_journal r
       JOIN public.subscription_payments p
         ON p.id=r.payment_id AND p.tenant_id=r.tenant_id
       CROSS JOIN LATERAL (
         SELECT bool_or(j.kind='claimed') AS claimed,
           bool_or(j.kind='contradicted') AS contradicted,
           bool_or(j.kind='released') AS released,
           bool_or(j.kind='observed'
             AND (j.observation_status='paid'
               OR j.reported_status='paid')) AS reported_paid
         FROM public.platform_payment_journal j
         WHERE j.tenant_id=r.tenant_id AND j.school_id=r.school_id
           AND j.payment_id=r.payment_id
       ) f
       WHERE r.kind='reserved'
         -- An applied exit is finished; a return owed stays listed (H-3).
         AND NOT EXISTS (SELECT 1 FROM public.platform_payment_held_exits a
           WHERE a.payment_id=r.payment_id AND a.kind='approved' AND a.exit='apply')
         AND ((p.status='pending' AND f.claimed) OR f.contradicted
           OR (f.released AND f.reported_paid)
           OR (p.status='refund_required' AND f.reported_paid)
           OR EXISTS (SELECT 1 FROM public.platform_payment_held_exits o
             WHERE o.payment_id=r.payment_id AND o.kind='approved'))
         AND ($1::uuid IS NULL OR (r.recorded_at, r.payment_id) >
           (SELECT k.recorded_at, k.payment_id FROM public.platform_payment_journal k
            WHERE k.payment_id=$1::uuid AND k.kind='reserved'))
       ORDER BY r.recorded_at, r.payment_id
       LIMIT $2`,
      [after ?? null, limit],
    );
    return result.rows.map((row) => ({
      paymentId: String(row.payment_id),
      tenantId: String(row.tenant_id),
      schoolId: String(row.school_id),
    }));
  }

  /** Random order, so rows that keep failing never starve the others. */
  async unsettledPaid(limit: number): Promise<PlatformPaymentAttention[]> {
    const result = await this.sql.query(
      `SELECT q.payment_id, q.tenant_id, q.school_id
       FROM public.platform_payment_quotes q
       JOIN public.subscription_payments p
         ON p.id=q.payment_id AND p.tenant_id=q.tenant_id
       WHERE p.status='pending'
         AND p.payment_reference='platform-dispatched:' || p.id::text
         AND EXISTS (SELECT 1 FROM public.platform_payment_journal j
           WHERE j.tenant_id=q.tenant_id AND j.school_id=q.school_id
             AND j.payment_id=q.payment_id AND j.observation_status='paid')
         AND NOT EXISTS (SELECT 1 FROM public.platform_payment_journal c
           WHERE c.tenant_id=q.tenant_id AND c.school_id=q.school_id
             AND c.payment_id=q.payment_id
             AND c.kind IN ('contradicted','released'))
       ORDER BY random()
       LIMIT $1`,
      [limit],
    );
    return result.rows.map((row) => ({
      paymentId: String(row.payment_id),
      tenantId: String(row.tenant_id),
      schoolId: String(row.school_id),
    }));
  }

  async journals(rows: readonly PlatformPaymentAttention[]) {
    const ceiling = rows.length * JOURNAL_ENTRIES_PER_PAYMENT;
    const result = await this.sql.query(
      `SELECT j.*, q.invoice_id, q.quote_id, q.country, q.currency,
         q.amount_minor::text AS amount_minor
       FROM public.platform_payment_journal j
       JOIN public.platform_payment_quotes q ON q.payment_id=j.payment_id
         AND q.tenant_id=j.tenant_id AND q.school_id=j.school_id
       WHERE (j.tenant_id, j.school_id, j.payment_id) IN
         (SELECT * FROM unnest($1::uuid[], $2::uuid[], $3::uuid[]))
       ORDER BY j.payment_id, j.sequence LIMIT $4`,
      [
        rows.map((row) => row.tenantId),
        rows.map((row) => row.schoolId),
        rows.map((row) => row.paymentId),
        ceiling + 1,
      ],
    );
    if (result.rows.length > ceiling)
      throw new Error('PLATFORM_PAYMENT_REVIEW_JOURNAL_CEILING');
    const journals = new Map<string, PlatformPaymentJournalEntry[]>();
    for (const row of result.rows) {
      const id = String(row.payment_id);
      const entries = journals.get(id) ?? [];
      entries.push(journalEntry(row));
      journals.set(id, entries);
    }
    return journals;
  }
}
