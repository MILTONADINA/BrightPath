import type {
  PlatformPaymentBinding,
  PlatformPaymentRecord,
  PlatformPaymentScope,
} from './platform-payment-contract';
import type {
  PlatformPaymentJournalEntry,
  PlatformPaymentJournalPort,
} from './platform-payment-ledger';
import { refuse } from './platform-payment-helper';
import {
  expectedFromRow,
  JOURNAL_COLUMNS,
  journalEntry,
  journalValues,
} from './platform-payment-journal-row';

/**
 * A binding must surface the driver's `code` and `constraint` on a rejected
 * query: a wrapped error turns a reused settlement back into a raw failure.
 */
export interface PlatformPaymentSql {
  query(
    sql: string,
    values?: unknown[],
  ): Promise<{ rows: Record<string, unknown>[] }>;
}
export interface PlatformPaymentConnection extends PlatformPaymentSql {
  release(): void;
}
/** A dedicated injected pool; never resolve ambient database or fee custody. */
export interface PlatformPaymentPool extends PlatformPaymentSql {
  connect(): Promise<PlatformPaymentConnection>;
}
/** 23505 on this index: a settled event id belongs to another scope's payment. */
const SETTLEMENT_INDEX = 'platform_payment_one_settlement_per_event';

/** A guard trigger's own refusal reaches the caller as a stable code. */
const GUARD_REFUSALS = [
  'PLATFORM_PAYMENT_ALREADY_PROMPTED',
  'PLATFORM_PAYMENT_QUOTE_STALE',
  'PLATFORM_PAYMENT_ATTEMPT_RELEASED',
  'PLATFORM_PAYMENT_RELEASE_REFUSED',
  'PLATFORM_PAYMENT_NOT_FOUND',
  'PLATFORM_PAYMENT_NOT_PAYABLE',
  'PLATFORM_PAYMENT_REFERENCE_HELD',
  'PLATFORM_PAYMENT_OVER_OUTSTANDING',
  'PLATFORM_PAYMENT_EXIT_REFUSED',
];

export function guardRefusal(error: unknown): string | undefined {
  return error instanceof Error
    ? GUARD_REFUSALS.find((code) => error.message === code)
    : undefined;
}

/** 23505 on this index: the provider reference is bound to another payment. */
const REFERENCE_INDEX = 'platform_payment_provider_reference';

function duplicateOn(error: unknown, index: string): boolean {
  return (
    !!error &&
    typeof error === 'object' &&
    'code' in error &&
    error.code === '23505' &&
    'constraint' in error &&
    error.constraint === index
  );
}

const LOCK =
  "SELECT pg_advisory_xact_lock(hashtextextended('brightpath:platform-payment-journal', 0))";

const HISTORY = `SELECT j.*, q.invoice_id, q.quote_id, q.country, q.currency,
         q.amount_minor::text AS amount_minor
       FROM public.platform_payment_journal j
       JOIN public.platform_payment_quotes q ON q.payment_id=j.payment_id
         AND q.tenant_id=j.tenant_id AND q.school_id=j.school_id
       WHERE j.tenant_id=$1::uuid AND j.school_id=$2::uuid AND j.payment_id=$3::uuid ORDER BY j.sequence`;

const APPEND = `INSERT INTO public.platform_payment_journal
         (tenant_id,school_id,payment_id,sequence,provider,merchant,${JOURNAL_COLUMNS.join()})
       VALUES ($1::uuid,$2::uuid,$3::uuid,$4,$5,$6,${JOURNAL_COLUMNS.map((_, i) => `$${i + 7}`).join()}) RETURNING sequence`;

/** A reservation is journalled only for exactly what the quote says is owed. */
async function assertQuoted(
  connection: PlatformPaymentSql,
  record: PlatformPaymentRecord,
) {
  const { expected } = record;
  const result = await connection.query(
    `SELECT payment_id, tenant_id, school_id, invoice_id, quote_id, country,
         currency, amount_minor::text AS amount_minor
       FROM public.platform_payment_quotes
       WHERE tenant_id=$1::uuid AND school_id=$2::uuid AND payment_id=$3::uuid`,
    [expected.tenantId, expected.schoolId, expected.paymentId],
  );
  const row = result.rows[0];
  const quoted = row && expectedFromRow(row);
  if (
    !quoted ||
    Object.keys(quoted).some(
      (field) =>
        quoted[field as keyof typeof quoted] !==
        expected[field as keyof typeof quoted],
    )
  )
    refuse('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
}

export class PostgresPlatformPaymentJournal implements PlatformPaymentJournalPort {
  constructor(private readonly pool: PlatformPaymentPool) {}

  async transact<T>(
    scope: PlatformPaymentScope,
    change: (events: readonly PlatformPaymentJournalEntry[]) => {
      entries: PlatformPaymentJournalEntry[];
      value: T;
    },
  ): Promise<T> {
    const connection = await this.pool.connect();
    let committed = false;
    try {
      await connection.query('BEGIN');
      await connection.query(LOCK);
      const stored = await connection.query(HISTORY, [
        scope.tenantId,
        scope.schoolId,
        scope.paymentId,
      ]);
      const events = stored.rows.map(journalEntry);
      const result = change(structuredClone(events));
      const original = events[0] ?? result.entries[0];
      let conflict = false;
      if (result.entries.length) {
        if (original?.kind !== 'reserved') refuse('PLATFORM_PAYMENT_NOT_FOUND');
        for (const [index, entry] of result.entries.entries()) {
          // A contradicted observation frees nothing.
          if (conflict && entry.kind === 'released') continue;
          if (entry.kind === 'reserved')
            await assertQuoted(connection, entry.record);
          const insert = (row: PlatformPaymentJournalEntry) =>
            connection.query(APPEND, [
              scope.tenantId,
              scope.schoolId,
              scope.paymentId,
              events.length + index + 1,
              original.record.provider,
              original.record.merchant,
              ...journalValues(row),
            ]);
          await connection.query('SAVEPOINT platform_payment_entry');
          try {
            const write = await insert(entry);
            if (!write.rows.length) conflict = true;
          } catch (error) {
            if (entry.kind === 'bound' && duplicateOn(error, REFERENCE_INDEX))
              refuse('PLATFORM_PAYMENT_REFERENCE_IN_USE');
            if (
              entry.kind !== 'observed' ||
              !duplicateOn(error, SETTLEMENT_INDEX)
            )
              throw error;
            await connection.query(
              'ROLLBACK TO SAVEPOINT platform_payment_entry',
            );
            conflict = true;
            const { eventId, fingerprint } = entry.observation;
            const known = events.some(
              (e) =>
                e.kind === 'contradicted' &&
                e.eventId === eventId &&
                e.fingerprint === fingerprint,
            );
            if (!known)
              await insert({
                kind: 'contradicted',
                actor: 'provider',
                at: entry.at,
                eventId,
                fingerprint,
              });
          }
        }
      }
      await connection.query('COMMIT');
      committed = true;
      if (conflict) refuse('PLATFORM_PAYMENT_REPLAY_CONFLICT');
      return result.value;
    } catch (error) {
      if (!committed) await connection.query('ROLLBACK');
      const code = guardRefusal(error);
      if (code) refuse(code);
      throw error;
    } finally {
      connection.release();
    }
  }

  /** Named by a provider-signed event, so the reference need not be bound. */
  async locateReleased(
    provider: string,
    merchant: string,
    signedFor: { tenantId: string; paymentId: string },
  ) {
    const result = await this.pool.query(
      `SELECT tenant_id, school_id, payment_id FROM public.platform_payment_journal
       WHERE tenant_id=$1 AND payment_id=$2 AND provider=$3 AND merchant=$4
         AND kind='released' LIMIT 1`,
      [signedFor.tenantId, signedFor.paymentId, provider, merchant],
    );
    const row = result.rows[0];
    return row
      ? {
          tenantId: String(row.tenant_id),
          schoolId: String(row.school_id),
          paymentId: String(row.payment_id),
        }
      : null;
  }

  /** Callback adapter authenticates first; this is not a tenant-facing search. */
  async locate(
    provider: string,
    merchant: string,
    binding: PlatformPaymentBinding,
  ) {
    const result = await this.pool.query(
      `SELECT tenant_id, school_id, payment_id FROM public.platform_payment_journal
       WHERE provider=$1 AND merchant=$2 AND kind='bound'
         AND provider_ref=$3 AND merchant_request_id=$4 LIMIT 2`,
      [provider, merchant, binding.providerRef, binding.merchantRequestId],
    );
    if (result.rows.length !== 1) return refuse('PLATFORM_PAYMENT_NOT_FOUND');
    const row = result.rows[0];
    return {
      tenantId: String(row.tenant_id),
      schoolId: String(row.school_id),
      paymentId: String(row.payment_id),
    };
  }
}
