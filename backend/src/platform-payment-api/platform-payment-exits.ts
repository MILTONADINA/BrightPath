import { refuse } from '../platform-payments/platform-payment-helper';
import {
  guardRefusal,
  type PlatformPaymentSql,
} from '../platform-payments/platform-payment-postgres';
import type { PlatformPaymentAttention } from './platform-payment-api.ports';
import type {
  PlatformExitInvoice,
  PlatformExitKind,
  PlatformHeldExit,
  PlatformHeldFacts,
  PlatformPaymentExits,
  PlatformStoredExit,
} from './platform-payment-exits.ports';

/** The newest draft of each payment with its approval and recorded return. */
const EXITS = `SELECT d.exit_id, d.payment_id, d.tenant_id, d.school_id, d.exit,
    d.invoice_id, d.reason, d.actor_id AS drafted_by,
    a.actor_id AS approved_by, r.provider_return_ref
  FROM public.platform_payment_held_exits d
  LEFT JOIN public.platform_payment_held_exits a
    ON a.exit_id=d.exit_id AND a.kind='approved'
  LEFT JOIN public.platform_payment_held_exits r
    ON r.exit_id=d.exit_id AND r.kind='returned'
  WHERE d.kind='drafted'`;

const text = (value: unknown): string | null =>
  typeof value === 'string' ? value : null;

function storedExit(row: Record<string, unknown>): PlatformStoredExit {
  return {
    exit_id: String(row.exit_id),
    payment_id: String(row.payment_id),
    tenant_id: String(row.tenant_id),
    school_id: String(row.school_id),
    exit: String(row.exit) as PlatformExitKind,
    invoice_id: text(row.invoice_id),
    reason: String(row.reason),
    drafted_by: String(row.drafted_by),
    approved_by: text(row.approved_by),
    provider_return_ref: text(row.provider_return_ref),
  };
}

/** The database functions hold the rules; this maps their refusals. */
export class PostgresPlatformPaymentExits implements PlatformPaymentExits {
  constructor(private readonly sql: PlatformPaymentSql) {}

  private async guarded(query: string, values: unknown[]) {
    try {
      return await this.sql.query(query, values);
    } catch (error) {
      const code = guardRefusal(error);
      if (code) refuse(code);
      throw error;
    }
  }

  async facts(rows: readonly PlatformPaymentAttention[]) {
    const ids = rows.map((row) => row.paymentId);
    const offers = await this.sql.query(
      `SELECT s.payment_id, public.platform_payment_exit_offer(
         s.tenant_id, s.school_id, s.payment_id) AS offer
       FROM unnest($1::uuid[], $2::uuid[], $3::uuid[])
         AS s(tenant_id, school_id, payment_id) LIMIT $4`,
      [
        rows.map((row) => row.tenantId),
        rows.map((row) => row.schoolId),
        ids,
        ids.length,
      ],
    );
    const exits = await this.sql.query(
      `${EXITS} AND d.payment_id = ANY($1::uuid[])
         AND d.seq = (SELECT max(n.seq) FROM public.platform_payment_held_exits n
           WHERE n.payment_id=d.payment_id AND n.kind='drafted')
       LIMIT $2`,
      [ids, ids.length],
    );
    const facts = new Map<string, PlatformHeldFacts>();
    for (const row of offers.rows) {
      const id = String(row.payment_id);
      const scope = rows.find((one) => one.paymentId === id);
      const offer = text(row.offer) as PlatformHeldFacts['offer'];
      const found = exits.rows.find((exit) => exit.payment_id === id);
      facts.set(id, {
        offer,
        exit: found ? this.view(storedExit(found)) : null,
        invoices: offer === 'apply' && scope ? await this.invoices(scope) : [],
      });
    }
    return facts;
  }

  private view(stored: PlatformStoredExit): PlatformHeldExit {
    return {
      exit_id: stored.exit_id,
      exit: stored.exit,
      invoice_id: stored.invoice_id,
      reason: stored.reason,
      drafted_by: stored.drafted_by,
      approved_by: stored.approved_by,
      provider_return_ref: stored.provider_return_ref,
    };
  }

  private async invoices(
    scope: PlatformPaymentAttention,
  ): Promise<PlatformExitInvoice[]> {
    const result = await this.sql.query(
      'SELECT * FROM public.platform_payment_exit_invoices($1::uuid,$2::uuid,$3::uuid)',
      [scope.tenantId, scope.schoolId, scope.paymentId],
    );
    return result.rows.map((row) => ({
      invoice_id: String(row.invoice_id),
      invoice_number: String(row.invoice_number),
      outstanding_minor: String(row.outstanding_minor),
    }));
  }

  async find(exitId: string) {
    const result = await this.sql.query(`${EXITS} AND d.exit_id=$1::uuid`, [
      exitId,
    ]);
    return result.rows[0] ? storedExit(result.rows[0]) : null;
  }

  async draft(
    paymentId: string,
    exit: PlatformExitKind,
    invoiceId: string | null,
    reason: string,
    actorId: string,
  ) {
    const result = await this.guarded(
      `SELECT public.platform_payment_exit_draft(q.tenant_id, q.school_id,
         q.payment_id, $2, $3::uuid, $4, $5::uuid) AS id
       FROM public.platform_payment_quotes q WHERE q.payment_id=$1::uuid`,
      [paymentId, exit, invoiceId, reason, actorId],
    );
    if (!result.rows[0]) return refuse('PLATFORM_PAYMENT_NOT_FOUND');
    return String(result.rows[0].id);
  }

  async approve(exitId: string, actorId: string) {
    const result = await this.guarded(
      `SELECT public.platform_payment_exit_approve(d.tenant_id, d.school_id,
         d.exit_id, $2::uuid)
       FROM public.platform_payment_held_exits d
       WHERE d.exit_id=$1::uuid AND d.kind='drafted'`,
      [exitId, actorId],
    );
    if (!result.rows[0]) refuse('PLATFORM_PAYMENT_NOT_FOUND');
  }

  async recordReturn(exitId: string, ref: string, actorId: string) {
    const result = await this.guarded(
      `SELECT public.platform_payment_exit_return(d.tenant_id, d.school_id,
         d.exit_id, $2, $3::uuid)
       FROM public.platform_payment_held_exits d
       WHERE d.exit_id=$1::uuid AND d.kind='drafted'`,
      [exitId, ref, actorId],
    );
    if (!result.rows[0]) refuse('PLATFORM_PAYMENT_EXIT_REFUSED');
  }
}
