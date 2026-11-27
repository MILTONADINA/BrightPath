import {
  attemptPrecondition,
  buildSignedHeaders,
  classifyAttempt,
  inboundCallbackSeparation,
  isLeaseExpired,
  reclaimLease,
  vetResolvedAddresses,
  verifyWebhookSignature,
} from '../common/graph-provider-webhook-delivery-policy-helper';

/**
 * Feature 76 FR-011 / FR-012 / US-76.4 sandbox case matrix. Each case runs
 * entirely against fixtures and the pure policy (no network, no provider
 * account, no live key), so it can never cause a real effect. The outcome is
 * computed by the policy under test and compared with the expected outcome;
 * the recorder stores both independently (FR-012).
 */

export type SandboxOutcome = 'DENIED' | 'RECONCILED';

/** Only the exact allowed sandbox; any other environment is refused. */
export const ALLOWED_SANDBOX_ENVIRONMENT = 'sandbox';

/** Inbound callback correlation fixture (callback-before-request, replay...). */
export interface SandboxCallback {
  environment: string;
  accountId: string;
  tenantId: string;
  correlationKey: string;
  eventId: string;
}

export interface SandboxContext {
  environment: string;
  accountId: string;
  tenantId: string;
  knownIntents: ReadonlySet<string>;
  seenEventIds: ReadonlySet<string>;
  quotaRemaining: number;
}

/**
 * Correlate an inbound callback to exactly one intent of the expected
 * environment, account and tenant. Substitution is DENIED; an unknown key is
 * parked (callback-before-request) and a seen event id is deduplicated, both
 * RECONCILED without a second effect.
 */
export function correlateCallback(
  cb: SandboxCallback,
  ctx: SandboxContext,
): { outcome: SandboxOutcome; reason: string } {
  if (cb.environment !== ctx.environment)
    return { outcome: 'DENIED', reason: 'wrong_environment' };
  if (cb.accountId !== ctx.accountId)
    return { outcome: 'DENIED', reason: 'wrong_account' };
  if (cb.tenantId !== ctx.tenantId)
    return { outcome: 'DENIED', reason: 'wrong_tenant' };
  if (ctx.seenEventIds.has(cb.eventId))
    return { outcome: 'RECONCILED', reason: 'duplicate_deduplicated' };
  if (!ctx.knownIntents.has(cb.correlationKey))
    return { outcome: 'RECONCILED', reason: 'parked_until_request' };
  return { outcome: 'RECONCILED', reason: 'matched' };
}

/** Quota exhaustion applies backpressure: delayed, never dropped. */
export function admitUnderQuota(remaining: number): {
  outcome: SandboxOutcome;
  reason: string;
} {
  return remaining > 0
    ? { outcome: 'RECONCILED', reason: 'admitted' }
    : { outcome: 'DENIED', reason: 'quota_backpressure' };
}

export interface SandboxCase {
  id: string;
  expected: SandboxOutcome;
  run: () => { outcome: SandboxOutcome; reason: string };
}

const KEY_A = `bpwhsec_${Buffer.alloc(32, 1).toString('base64')}`;
const KEY_B = `bpwhsec_${Buffer.alloc(32, 2).toString('base64')}`;
const T0 = 1_800_000_000;
const BASE: SandboxContext = {
  environment: ALLOWED_SANDBOX_ENVIRONMENT,
  accountId: 'acct_sandbox',
  tenantId: 'tenant_sandbox',
  knownIntents: new Set(['intent-1']),
  seenEventIds: new Set(['evt-seen']),
  quotaRemaining: 0,
};
const CB: SandboxCallback = {
  environment: ALLOWED_SANDBOX_ENVIRONMENT,
  accountId: 'acct_sandbox',
  tenantId: 'tenant_sandbox',
  correlationKey: 'intent-1',
  eventId: 'evt-new',
};

function verified(
  ok: boolean,
  reason: string,
): { outcome: SandboxOutcome; reason: string } {
  return ok ? { outcome: 'RECONCILED', reason } : { outcome: 'DENIED', reason };
}

/** The FR-011 matrix; each case names the expected recorded outcome. */
export const PROVIDER_SANDBOX_CASES: readonly SandboxCase[] = [
  {
    id: 'wrong_environment',
    expected: 'DENIED',
    run: () => correlateCallback({ ...CB, environment: 'live' }, BASE),
  },
  {
    id: 'wrong_account',
    expected: 'DENIED',
    run: () => correlateCallback({ ...CB, accountId: 'acct_other' }, BASE),
  },
  {
    id: 'wrong_tenant',
    expected: 'DENIED',
    run: () => correlateCallback({ ...CB, tenantId: 'tenant_other' }, BASE),
  },
  {
    id: 'key_rotation_overlap',
    expected: 'RECONCILED',
    run: () => {
      const h = buildSignedHeaders('evt-1', T0, '{}', [KEY_B, KEY_A]);
      return verified(
        verifyWebhookSignature(KEY_A, h, '{}', T0),
        'previous_key_verifies_in_overlap',
      );
    },
  },
  {
    id: 'signature_canonicalization',
    expected: 'DENIED',
    run: () => {
      const h = buildSignedHeaders('evt-1', T0, '{"a":1}', [KEY_A]);
      return verified(
        verifyWebhookSignature(KEY_A, h, '{ "a": 1 }', T0),
        'altered_bytes',
      );
    },
  },
  {
    id: 'replay',
    expected: 'DENIED',
    run: () => {
      const h = buildSignedHeaders('evt-1', T0, '{}', [KEY_A]);
      return verified(
        verifyWebhookSignature(KEY_A, h, '{}', T0 + 3600),
        'stale_timestamp',
      );
    },
  },
  {
    id: 'ssrf_metadata',
    expected: 'DENIED',
    run: () => {
      const d = vetResolvedAddresses(
        'https://hooks.example.org/x',
        [{ address: '169.254.169.254' }],
        true,
      );
      return d.allow
        ? { outcome: 'RECONCILED', reason: 'allowed' }
        : { outcome: 'DENIED', reason: d.reason };
    },
  },
  {
    id: 'duplicate_callback',
    expected: 'RECONCILED',
    run: () => correlateCallback({ ...CB, eventId: 'evt-seen' }, BASE),
  },
  {
    id: 'reordered_or_late_callback',
    expected: 'RECONCILED',
    run: () =>
      correlateCallback({ ...CB, correlationKey: 'intent-later' }, BASE),
  },
  {
    id: 'callback_before_request',
    expected: 'RECONCILED',
    run: () =>
      correlateCallback({ ...CB, correlationKey: 'intent-unknown' }, BASE),
  },
  {
    id: 'timeout_after_effect',
    expected: 'RECONCILED',
    run: () => {
      // A timeout may have taken effect at the receiver: it must be
      // INDETERMINATE (retried under the same identity), never a verdict.
      const c = classifyAttempt({ kind: 'timeout' });
      return {
        outcome: c === 'INDETERMINATE' ? 'RECONCILED' : 'DENIED',
        reason: c.toLowerCase(),
      };
    },
  },
  {
    id: 'partial_batch',
    expected: 'RECONCILED',
    run: () => {
      const classes = [
        { kind: 'response', status: 200 },
        { kind: 'response', status: 503 },
      ] as const;
      const retry = classes
        .map((r) => classifyAttempt(r))
        .filter((c) => c === 'RETRY').length;
      return {
        outcome: retry === 1 ? 'RECONCILED' : 'DENIED',
        reason: `retry_${retry}_of_${classes.length}`,
      };
    },
  },
  {
    id: 'quota_exhaustion',
    expected: 'DENIED',
    run: () => admitUnderQuota(BASE.quotaRemaining),
  },
  {
    id: 'provider_outage',
    expected: 'RECONCILED',
    run: () => {
      const c = classifyAttempt({ kind: 'response', status: 503 });
      return {
        outcome: c === 'RETRY' ? 'RECONCILED' : 'DENIED',
        reason: c.toLowerCase(),
      };
    },
  },
  {
    id: 'disable_reenable',
    expected: 'DENIED',
    run: () => {
      const p = attemptPrecondition({
        subscriptionStatus: 'DISABLED',
        featureAdmitted: true,
      });
      return p.proceed
        ? { outcome: 'RECONCILED', reason: 'proceeded' }
        : { outcome: 'DENIED', reason: p.reason };
    },
  },
  {
    id: 'subscription_revocation',
    expected: 'DENIED',
    run: () => {
      const p = attemptPrecondition({
        subscriptionStatus: 'REVOKED',
        featureAdmitted: true,
      });
      return p.proceed
        ? { outcome: 'RECONCILED', reason: 'proceeded' }
        : { outcome: 'DENIED', reason: p.reason };
    },
  },
  {
    id: 'tenant_signature_on_inbound',
    expected: 'DENIED',
    run: () => {
      const s = inboundCallbackSeparation(
        buildSignedHeaders('evt-1', T0, '{}', [KEY_A]),
      );
      return s.accept
        ? { outcome: 'RECONCILED', reason: 'accepted' }
        : { outcome: 'DENIED', reason: s.reason };
    },
  },
  {
    id: 'manual_recovery_lease_reclaim',
    expected: 'RECONCILED',
    run: () => {
      const now = new Date(T0 * 1000);
      const state = {
        deliveryId: 'd-1',
        eventId: 'e-1',
        leaseOwner: 'w-1',
        leaseExpiresAt: new Date(now.getTime() - 1),
      };
      const next = isLeaseExpired(state, now)
        ? reclaimLease(state, 'w-2', now, 60_000)
        : null;
      const same =
        next !== null && next.deliveryId === 'd-1' && next.eventId === 'e-1';
      return verified(same, 'same_identity_reclaimed');
    },
  },
];

/**
 * FR-011 cases that need state outside this pure matrix. Privacy deletion is
 * exercised by the real WebhookRetentionService in the spec. Feature 76
 * migration step 2 is now proved in-mount (before/after, rerun and tenant
 * isolation in webhook-secret-migration.FR-011.spec.ts); the recorded
 * 'migration' case still needs a real database for the SQL contract DDL, which
 * cannot be applied here.
 */
export const PROVIDER_SANDBOX_DB_CASES = ['migration'] as const;
