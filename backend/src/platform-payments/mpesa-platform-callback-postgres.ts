import type {
  MpesaCallbackReceipt,
  MpesaCallbackStore,
} from './mpesa-platform-callback';
import type { PlatformPaymentPool } from './platform-payment-postgres';
import { refuse } from './platform-payment-helper';

export class PostgresMpesaCallbackStore implements MpesaCallbackStore {
  constructor(private readonly pool: PlatformPaymentPool) {}

  async locate(merchant: string, correlationDigest: string) {
    const result = await this.pool.query(
      `SELECT tenant_id, school_id, payment_id FROM public.platform_payment_journal
       WHERE provider='mpesa' AND merchant=$1 AND entry->>'kind'='dispatched'
         AND entry->>'callbackDigest'=$2 LIMIT 2`,
      [merchant, correlationDigest],
    );
    if (!result.rows.length) return null;
    if (result.rows.length !== 1)
      return refuse('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    const row = result.rows[0];
    return {
      tenantId: String(row.tenant_id),
      schoolId: String(row.school_id),
      paymentId: String(row.payment_id),
    };
  }

  async record(receipt: MpesaCallbackReceipt) {
    await this.pool.query(
      `INSERT INTO public.platform_payment_callback_receipts
         (tenant_id,school_id,payment_id,merchant,correlation_digest,body_digest,disposition,observed_at)
       VALUES ($1::uuid,$2::uuid,$3::uuid,$4,$5,$6,$7,$8::timestamptz)`,
      [
        receipt.scope?.tenantId ?? null,
        receipt.scope?.schoolId ?? null,
        receipt.scope?.paymentId ?? null,
        receipt.merchant,
        receipt.correlationDigest,
        receipt.bodyDigest,
        receipt.disposition,
        receipt.at,
      ],
    );
  }
}
