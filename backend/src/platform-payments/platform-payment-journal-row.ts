import type {
  PlatformPaymentExpected,
  PlatformPaymentObservation,
} from './platform-payment-contract';
import type { PlatformPaymentJournalEntry } from './platform-payment-ledger';

/**
 * The journal's typed columns and the ledger's entry union, in one place. What
 * is owed is read from the quote join, never from a journal column.
 */

/** Columns an entry fills; `JOURNAL_COLUMNS` order is `journalValues` order. */
export const JOURNAL_COLUMNS = [
  'kind',
  'actor',
  'occurred_at',
  'callback_digest',
  'provider_ref',
  'merchant_request_id',
  'observation_status',
  'event_id',
  'fingerprint',
  'reported_status',
  'mismatch',
  'mpesa_reason',
  'mpesa_receipt',
  'mpesa_provenance',
  'release_reason',
  'operator_actor_id',
  'operator_evidence',
] as const;

export function journalValues(entry: PlatformPaymentJournalEntry): unknown[] {
  const columns: Partial<Record<(typeof JOURNAL_COLUMNS)[number], unknown>> = {
    kind: entry.kind,
    actor: entry.actor,
    occurred_at: entry.at,
  };
  if (entry.kind === 'dispatched')
    columns.callback_digest = entry.callbackDigest;
  if (entry.kind === 'bound') {
    columns.provider_ref = entry.binding.providerRef;
    columns.merchant_request_id = entry.binding.merchantRequestId;
  }
  if (entry.kind === 'observed') {
    const { observation } = entry;
    columns.observation_status = observation.status;
    columns.event_id = observation.eventId;
    columns.fingerprint = observation.fingerprint;
    columns.reported_status = observation.reportedStatus;
    columns.mismatch = observation.mismatch;
    columns.mpesa_reason = observation.mpesa?.reason;
    columns.mpesa_receipt = observation.mpesa?.receipt;
    columns.mpesa_provenance = observation.mpesa?.provenance;
  }
  if (entry.kind === 'contradicted') {
    columns.event_id = entry.eventId;
    columns.fingerprint = entry.fingerprint;
  }
  if (entry.kind === 'released') {
    columns.release_reason = entry.reason;
    columns.operator_actor_id = entry.operator?.actorId;
    columns.operator_evidence = entry.operator?.evidence;
  }
  return JOURNAL_COLUMNS.map((name) => columns[name] ?? null);
}

/** Only the fields that were stored: an absent column stays an absent key. */
function present<T extends object>(value: Record<string, unknown>): T {
  return Object.fromEntries(
    Object.entries(value).filter(([, field]) => field != null),
  ) as T;
}

export function expectedFromRow(
  row: Record<string, unknown>,
): PlatformPaymentExpected {
  return {
    paymentId: String(row.payment_id),
    tenantId: String(row.tenant_id),
    schoolId: String(row.school_id),
    invoiceId: String(row.invoice_id),
    quoteId: String(row.quote_id),
    country: String(row.country),
    currency: String(row.currency) as PlatformPaymentExpected['currency'],
    amountMinor: String(row.amount_minor),
  };
}

/** The migrations' constraints and triggers own each kind's required columns. */
export function journalEntry(
  row: Record<string, unknown>,
): PlatformPaymentJournalEntry {
  const base = {
    actor: row.actor as 'server' | 'provider',
    at: new Date(row.occurred_at as string | Date).toISOString(),
  };
  const kind = row.kind as PlatformPaymentJournalEntry['kind'];
  switch (kind) {
    case 'reserved':
      return {
        ...base,
        kind,
        record: {
          expected: expectedFromRow(row),
          provider: String(row.provider),
          merchant: String(row.merchant),
          binding: null,
          status: 'pending',
        },
      };
    case 'claimed':
      return { ...base, kind };
    case 'dispatched':
      return {
        ...base,
        kind,
        ...present<{ callbackDigest?: string }>({
          callbackDigest: row.callback_digest,
        }),
      };
    case 'bound':
      return {
        ...base,
        kind,
        binding: {
          providerRef: String(row.provider_ref),
          merchantRequestId: String(row.merchant_request_id),
        },
      };
    case 'observed': {
      const mpesa = present({
        reason: row.mpesa_reason,
        receipt: row.mpesa_receipt,
        provenance: row.mpesa_provenance,
      });
      return {
        ...base,
        kind,
        observation: present<PlatformPaymentObservation>({
          status: row.observation_status,
          eventId: row.event_id,
          fingerprint: row.fingerprint,
          reportedStatus: row.reported_status,
          mismatch: row.mismatch,
          mpesa: Object.keys(mpesa).length ? mpesa : null,
        }),
      };
    }
    case 'contradicted':
      return {
        ...base,
        kind,
        eventId: String(row.event_id),
        fingerprint: String(row.fingerprint),
      };
    case 'released':
      return {
        ...base,
        kind,
        reason: row.release_reason as Extract<
          PlatformPaymentJournalEntry,
          { kind: 'released' }
        >['reason'],
        ...present<{ operator?: { actorId: string; evidence: string } }>({
          operator:
            row.operator_actor_id == null
              ? null
              : {
                  actorId: row.operator_actor_id,
                  evidence: row.operator_evidence,
                },
        }),
      };
  }
}
