import type {
  PlatformPaymentBinding,
  PlatformPaymentExpected,
  PlatformPaymentHint,
  PlatformPaymentLedger,
  PlatformPaymentObservation,
  PlatformPaymentRecord,
  PlatformPaymentReleaseReason,
  PlatformPaymentRuntime,
  PlatformPaymentScope,
} from './platform-payment-contract';
import {
  fingerprint,
  PlatformPaymentError,
  refuse,
  validateExpected,
} from './platform-payment-helper';

/** Journal event proving the server's own initiation reply named a reference. */
const REFERENCE_CONFIRMED = 'initiation:reference:';

export type PlatformPaymentJournalEntry = {
  at: string;
  actor: 'server' | 'provider';
} & (
  | { kind: 'reserved'; record: PlatformPaymentRecord }
  | { kind: 'claimed' }
  | { kind: 'dispatched'; callbackDigest?: string }
  | { kind: 'bound'; binding: PlatformPaymentBinding }
  | { kind: 'observed'; observation: PlatformPaymentObservation }
  | { kind: 'contradicted'; eventId: string; fingerprint: string }
  | {
      kind: 'released';
      reason: PlatformPaymentReleaseReason;
      operator?: { actorId: string; evidence: string };
    }
);

/**
 * Persistence integration boundary: transact serializes by tenant/school/payment
 * and atomically appends entries with the audit facts, never replaces history.
 * locate is a closed provider-control-plane lookup of a durably bound reference.
 * The persistent writer must additionally serialize provider/account/event ids
 * across payment scopes and atomically dispute both in-scope intents on a
 * re-pointed event (INV-MONEY-027); per-payment memory tests cannot prove that.
 * PostgresPlatformPaymentJournal provides this boundary with a global practice
 * writer lock and database-triggered cross-intent contradiction fan-out.
 */
export interface PlatformPaymentJournalPort {
  transact<T>(
    scope: PlatformPaymentScope,
    change: (events: readonly PlatformPaymentJournalEntry[]) => {
      entries: PlatformPaymentJournalEntry[];
      value: T;
    },
  ): Promise<T>;
  locate(
    provider: string,
    merchant: string,
    binding: PlatformPaymentBinding,
  ): Promise<PlatformPaymentScope>;
  /** The scope of a released attempt, or null. */
  locateReleased(
    provider: string,
    merchant: string,
    signedFor: { tenantId: string; paymentId: string },
  ): Promise<PlatformPaymentScope | null>;
}

/** Append-only ledger semantics; storage is required, never silently ephemeral. */
export class PlatformPaymentJournalLedger implements PlatformPaymentLedger {
  constructor(
    private readonly journal: PlatformPaymentJournalPort,
    private readonly runtime: PlatformPaymentRuntime,
  ) {}

  reserve(
    expected: PlatformPaymentExpected,
    provider: string,
    merchant: string,
  ) {
    validateExpected(expected);
    return this.journal.transact(expected, (events) => {
      const record: PlatformPaymentRecord = {
        expected: structuredClone(expected),
        provider,
        merchant,
        binding: null,
        status: 'pending',
      };
      if (events.length) {
        const existing = this.fold(expected, events);
        const original = events[0];
        const fields: readonly (keyof PlatformPaymentExpected)[] = [
          'tenantId',
          'schoolId',
          'paymentId',
          'invoiceId',
          'quoteId',
          'country',
          'currency',
          'amountMinor',
        ];
        if (
          original.kind !== 'reserved' ||
          original.record.provider !== provider ||
          original.record.merchant !== merchant ||
          !fields.every(
            (field) => original.record.expected[field] === expected[field],
          )
        )
          refuse('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
        return { entries: [], value: existing };
      }
      return {
        entries: [{ ...this.audit('server'), kind: 'reserved', record }],
        value: structuredClone(record),
      };
    });
  }

  get(scope: PlatformPaymentScope) {
    return this.journal.transact(scope, (events) => ({
      entries: [],
      value: this.fold(scope, events),
    }));
  }

  async locate(provider: string, merchant: string, hint: PlatformPaymentHint) {
    const scope = await this.journal.locate(provider, merchant, hint);
    const row = await this.get(scope);
    if (
      row.provider !== provider ||
      row.merchant !== merchant ||
      row.binding?.providerRef !== hint.providerRef ||
      row.binding.merchantRequestId !== hint.merchantRequestId
    )
      refuse('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    return row;
  }

  async locateLost(
    provider: string,
    merchant: string,
    hint: PlatformPaymentHint,
  ) {
    const scope =
      hint.signedFor &&
      (await this.journal.locateReleased(provider, merchant, hint.signedFor));
    if (!scope) return null;
    const row = await this.get(scope);
    return row.binding ? null : row;
  }

  claim(scope: PlatformPaymentScope) {
    return this.journal.transact(scope, (events) => {
      this.fold(scope, events);
      if (events.some((e) => e.kind === 'claimed'))
        return { entries: [], value: false };
      return {
        entries: [{ ...this.audit('server'), kind: 'claimed' }],
        value: true,
      };
    });
  }

  releaseUndispatched(scope: PlatformPaymentScope) {
    return this.journal.transact(scope, (events) => {
      const row = this.fold(scope, events);
      const untouched =
        row.claimed &&
        !row.released &&
        !events.some((e) =>
          ['dispatched', 'bound', 'observed'].includes(e.kind),
        );
      if (!untouched) return { entries: [], value: row };
      const entry = this.releaseEntry('never_dispatched');
      return {
        entries: [entry],
        value: this.fold(scope, [...events, entry]),
      };
    });
  }

  release(
    scope: PlatformPaymentScope,
    reason: PlatformPaymentReleaseReason,
    operator?: { actorId: string; evidence: string },
  ) {
    return this.journal.transact(scope, (events) => {
      if (this.fold(scope, events).released)
        return { entries: [], value: undefined };
      return {
        entries: [this.releaseEntry(reason, operator)],
        value: undefined,
      };
    });
  }

  bind(
    scope: PlatformPaymentScope,
    binding: PlatformPaymentBinding,
    source: 'initiation' | 'callback' = 'initiation',
  ) {
    return this.journal.transact(scope, (events) => {
      const row = this.fold(scope, events);
      if (!events.some((e) => e.kind === 'claimed') || !binding.providerRef)
        refuse('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
      if (row.binding) {
        if (
          row.binding.providerRef !== binding.providerRef ||
          row.binding.merchantRequestId !== binding.merchantRequestId
        )
          refuse('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
        if (source !== 'initiation' || !row.referenceUnconfirmed)
          return { entries: [], value: undefined };
        const digest = fingerprint(binding.providerRef);
        return {
          entries: [
            {
              ...this.audit('server'),
              kind: 'observed',
              observation: {
                status: 'indeterminate',
                eventId: `${REFERENCE_CONFIRMED}${digest}`,
                fingerprint: digest,
              },
            },
          ],
          value: undefined,
        };
      }
      return {
        entries: [
          {
            ...this.audit(source === 'callback' ? 'provider' : 'server'),
            kind: 'bound',
            binding: {
              providerRef: binding.providerRef,
              merchantRequestId: binding.merchantRequestId,
            },
          },
        ],
        value: undefined,
      };
    });
  }

  async append(
    scope: PlatformPaymentScope,
    observation: PlatformPaymentObservation,
  ) {
    try {
      await this.record(scope, observation);
    } catch (error) {
      if (
        !(error instanceof PlatformPaymentError) ||
        error.code !== 'PLATFORM_PAYMENT_OVER_OUTSTANDING'
      )
        throw error;
      // Money for more than is still due is held for reconciliation.
      await this.record(scope, {
        ...observation,
        status: 'indeterminate',
        reportedStatus: 'paid',
        mismatch: 'over_outstanding',
      });
    }
  }

  private async record(
    scope: PlatformPaymentScope,
    observation: PlatformPaymentObservation,
  ) {
    const conflict = await this.journal.transact(scope, (events) => {
      const row = this.fold(scope, events);
      if (!row.binding && observation.status !== 'indeterminate')
        refuse('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
      // A held payment is recorded as unclear, never as paid or failed.
      const held =
        row.status !== 'paid' &&
        (row.reconciliationRequired || row.referenceUnconfirmed);
      const reported = observation.status;
      const recorded: PlatformPaymentObservation =
        held && (reported === 'paid' || reported === 'failed')
          ? {
              ...observation,
              status: 'indeterminate',
              reportedStatus: reported,
            }
          : observation;
      const prior = events.filter(
        (e) =>
          e.kind === 'observed' &&
          e.observation.eventId === observation.eventId,
      );
      if (
        prior.some(
          (e) =>
            e.kind === 'observed' &&
            e.observation.fingerprint !== observation.fingerprint,
        )
      ) {
        // An identical replay of a recorded contradiction appends nothing.
        const known = events.some(
          (e) =>
            e.kind === 'contradicted' &&
            e.eventId === observation.eventId &&
            e.fingerprint === observation.fingerprint,
        );
        const entries: PlatformPaymentJournalEntry[] = known
          ? []
          : [
              {
                ...this.audit('provider'),
                kind: 'contradicted',
                eventId: observation.eventId,
                fingerprint: observation.fingerprint,
              },
            ];
        return { entries, value: true };
      }
      if (
        prior.some(
          (e) =>
            e.kind === 'observed' &&
            e.observation.status === recorded.status &&
            e.observation.reportedStatus === recorded.reportedStatus &&
            // A replay of a success already held as over what is due.
            (e.observation.mismatch === recorded.mismatch ||
              (!recorded.mismatch &&
                e.observation.mismatch === 'over_outstanding')),
        )
      )
        return { entries: [], value: false };
      const entries: PlatformPaymentJournalEntry[] = [
        {
          ...this.audit(
            observation.eventId === 'initiation:unknown' || observation.mpesa
              ? 'server'
              : 'provider',
          ),
          kind: 'observed',
          observation: structuredClone(recorded),
        },
      ];
      // A terminal provider failure frees the invoice for another attempt.
      if (
        recorded.status === 'failed' &&
        row.status !== 'paid' &&
        row.status !== 'quarantined' &&
        !row.released
      )
        entries.push(this.releaseEntry('terminal_failure'));
      return { entries, value: false };
    });
    if (conflict) refuse('PLATFORM_PAYMENT_REPLAY_CONFLICT');
  }

  private audit(actor: 'server' | 'provider') {
    return { actor, at: this.runtime.now().toISOString() };
  }

  private releaseEntry(
    reason: PlatformPaymentReleaseReason,
    operator?: { actorId: string; evidence: string },
  ): PlatformPaymentJournalEntry {
    return {
      ...this.audit('server'),
      kind: 'released',
      reason,
      ...(operator ? { operator } : {}),
    };
  }

  /** The row a journal read by the caller folds to; writes nothing. */
  project(
    scope: PlatformPaymentScope,
    events: readonly PlatformPaymentJournalEntry[],
  ): PlatformPaymentRecord {
    return this.fold(scope, events);
  }

  private fold(
    scope: PlatformPaymentScope,
    events: readonly PlatformPaymentJournalEntry[],
  ) {
    const first = events[0];
    if (!first || first.kind !== 'reserved')
      return refuse('PLATFORM_PAYMENT_NOT_FOUND');
    const row = structuredClone(first.record);
    if (
      row.expected.tenantId !== scope.tenantId ||
      row.expected.schoolId !== scope.schoolId ||
      row.expected.paymentId !== scope.paymentId
    )
      refuse('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    for (const event of events.slice(1)) {
      if (event.kind === 'contradicted') row.status = 'quarantined';
      if (event.kind === 'claimed') {
        row.claimed = true;
        row.claimedAt = event.at;
      }
      if (event.kind === 'dispatched') row.dispatchedAt = event.at;
      if (event.kind === 'released') {
        row.released = event.reason;
        if (row.status !== 'quarantined') row.status = 'failed';
      }
      // Money reported for a given-up attempt is held for an operator.
      if (
        event.kind === 'observed' &&
        row.released &&
        (event.observation.status === 'paid' ||
          event.observation.reportedStatus === 'paid')
      )
        row.status = 'quarantined';
      if (event.kind === 'bound') {
        row.binding = structuredClone(event.binding);
        if (event.actor === 'provider') row.referenceUnconfirmed = true;
      }
      if (event.kind !== 'observed' || row.status === 'quarantined') continue;
      if (
        event.actor === 'server' &&
        event.observation.eventId.startsWith(REFERENCE_CONFIRMED)
      )
        delete row.referenceUnconfirmed;
      const status = event.observation.status;
      if (row.status === 'paid') continue;
      if (event.observation.mpesa?.reason || event.observation.mismatch)
        row.reconciliationRequired = true;
      if (row.reconciliationRequired) {
        row.status = 'indeterminate';
        continue;
      }
      if (row.status === 'failed' && status === 'paid')
        row.status = 'quarantined';
      else if (row.status !== 'failed') row.status = status;
    }
    return row;
  }
}
