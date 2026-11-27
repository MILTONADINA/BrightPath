import {
  ENABLED_MATRIX_EVIDENCE,
  ProviderOperationDecision,
  ProviderOperationRequest,
  ProviderEvidence,
  advertisedOperations,
  decideProviderOperation,
  decisionsInvalidatedBy,
  deriveOperationStatus,
  RELEASE_AUTHORITY_ENFORCED,
} from './graph-provider-custody-policy-helper';
import {
  EDGE_FUNCTION_REGISTRY,
  edgeInvocationAdmitted,
} from './edge-function-registry.helper';
import {
  browserSdkExceptionAdmits,
  buildStartRecord,
  containsProviderSecret,
  generateCeremonySecrets,
  verifyCallback,
} from '../integrations/provider-custody-oauth-policy.helper';
import {
  RESUMABLE_TRANSFER_AVAILABLE,
  attachRefusal,
  nextState,
  promotionRefusal,
  readable,
} from '../files/file-lifecycle-policy.helper';

const NOW = new Date('2026-11-10T12:00:00Z');
const LATER = new Date('2027-11-10T12:00:00Z');
const PAST = new Date('2026-01-01T00:00:00Z');

function ev(
  kind: ProviderEvidence['kind'],
  over: Partial<ProviderEvidence> = {},
): ProviderEvidence {
  return {
    kind,
    digest: `sha256:${kind}`,
    environment: 'sandbox',
    valid_to: LATER,
    revoked: false,
    ...over,
  };
}

function mpesaDecision(
  over: Partial<ProviderOperationDecision> = {},
): ProviderOperationDecision {
  return {
    id: 'dec-mpesa',
    catalogue_operation_id: 'finance.collection.mobile_money',
    provider: 'mpesa',
    product_version: 'daraja-v1',
    country: 'KE',
    currency: 'KES',
    account_ref: 'shortcode-174379',
    signing_key_ref: 'key-1',
    environment: 'sandbox',
    status: 'SANDBOX_VERIFIED',
    valid_from: PAST,
    valid_to: LATER,
    required_evidence: ['account_contract', 'callback_contract'],
    evidence: [ev('account_contract'), ev('callback_contract')],
    ...over,
  };
}

function mpesaRequest(
  over: Partial<ProviderOperationRequest> = {},
): ProviderOperationRequest {
  return {
    catalogue_operation_id: 'finance.collection.mobile_money',
    provider: 'mpesa',
    product_version: 'daraja-v1',
    country: 'KE',
    currency: 'KES',
    account_ref: 'shortcode-174379',
    signing_key_ref: 'key-1',
    environment: 'sandbox',
    ...over,
  };
}

describe('FR-019 / US-73.5 a provider name is a candidate, not support (BP-BLUEPRINT-0441-AC-001)', () => {
  it('denies with no_decision when only a settings row exists', () => {
    expect(decideProviderOperation(mpesaRequest(), [], NOW)).toEqual({
      kind: 'deny',
      reason: 'no_decision',
      decision_id: null,
    });
  });

  it('a CANDIDATE decision advertises nothing and admits nothing', () => {
    const d = mpesaDecision({ status: 'CANDIDATE' });
    expect(decideProviderOperation(mpesaRequest(), [d], NOW)).toMatchObject({
      kind: 'deny',
      reason: 'candidate_only',
    });
    expect(advertisedOperations([d], NOW)).toEqual([]);
  });
});

describe('FR-018 exact operation proof (BP-BLUEPRINT-0448-AC-001, 0343-R01-AC-001)', () => {
  const approved = [mpesaDecision()];
  it('admits the exact approved M-Pesa sandbox collection', () => {
    expect(
      decideProviderOperation(mpesaRequest(), approved, NOW),
    ).toMatchObject({ kind: 'allow', decision_id: 'dec-mpesa' });
  });
  it.each([
    ['MTN MoMo', { provider: 'mtn_momo' }, 'no_decision'],
    ['Airtel', { provider: 'airtel_money' }, 'no_decision'],
    ['another currency', { currency: 'UGX' }, 'currency_mismatch'],
    ['another merchant account', { account_ref: 'other' }, 'account_mismatch'],
    [
      'a refund',
      { catalogue_operation_id: 'finance.refund.mobile_money' },
      'no_decision',
    ],
    [
      'a payout',
      { catalogue_operation_id: 'finance.payout.mobile_money' },
      'no_decision',
    ],
    [
      'live from a sandbox pass',
      { environment: 'live' as const },
      'environment_mismatch',
    ],
  ])('denies %s', (_l, over, reason) => {
    expect(
      decideProviderOperation(mpesaRequest(over), approved, NOW),
    ).toMatchObject({ kind: 'deny', reason });
  });
});

describe('FR-016 sandbox merchant / version / expired callback blocks only that provider (BP-BLUEPRINT-0260-R01-AC-001)', () => {
  it('expired callback contract denies M-Pesa while a separate provider stays allowed', () => {
    const mpesa = mpesaDecision({
      evidence: [
        ev('account_contract'),
        ev('callback_contract', { valid_to: PAST }),
      ],
    });
    const stripe = mpesaDecision({
      id: 'dec-card',
      provider: 'card_gateway',
      account_ref: 'acct-1',
    });
    expect(
      decideProviderOperation(mpesaRequest(), [mpesa, stripe], NOW),
    ).toMatchObject({
      kind: 'deny',
      reason: 'evidence_expired',
    });
    expect(
      decideProviderOperation(
        mpesaRequest({ provider: 'card_gateway', account_ref: 'acct-1' }),
        [mpesa, stripe],
        NOW,
      ),
    ).toMatchObject({ kind: 'allow', decision_id: 'dec-card' });
  });
  it('wrong product version denies', () => {
    expect(
      decideProviderOperation(
        mpesaRequest({ product_version: 'daraja-v2' }),
        [mpesaDecision()],
        NOW,
      ),
    ).toMatchObject({ kind: 'deny', reason: 'product_version_mismatch' });
  });
  it('a live decision without LIVE_APPROVED status is sandbox_only', () => {
    const d = mpesaDecision({
      environment: 'live',
      status: 'SANDBOX_VERIFIED',
    });
    expect(
      decideProviderOperation(
        mpesaRequest({ environment: 'live' }),
        [d],
        NOW,
        true,
      ),
    ).toMatchObject({ kind: 'deny', reason: 'sandbox_only' });
  });
});

describe('FR-017 expired SMS pricing / unsupported purpose blocks dispatch; email stays usable (BP-BLUEPRINT-0289-R02-AC-001)', () => {
  const sms = mpesaDecision({
    id: 'dec-sms',
    catalogue_operation_id: 'communication.sms.dispatch',
    provider: 'sms_gateway',
    currency: null,
    required_evidence: ['pricing', 'purpose_approval'],
    evidence: [ev('pricing', { valid_to: PAST }), ev('purpose_approval')],
    admitted_purposes: ['fee_reminder'],
  });
  const email = mpesaDecision({
    id: 'dec-email',
    catalogue_operation_id: 'communication.email.dispatch',
    provider: 'email_gateway',
    currency: null,
    required_evidence: ['account_contract'],
    evidence: [ev('account_contract')],
  });
  const smsReq = mpesaRequest({
    catalogue_operation_id: 'communication.sms.dispatch',
    provider: 'sms_gateway',
    currency: null,
    purpose: 'fee_reminder',
  });
  it('expired pricing denies SMS', () => {
    expect(decideProviderOperation(smsReq, [sms, email], NOW)).toMatchObject({
      kind: 'deny',
      reason: 'evidence_expired',
    });
  });
  it('unsupported purpose denies SMS', () => {
    expect(
      decideProviderOperation({ ...smsReq, purpose: 'marketing' }, [sms], NOW),
    ).toMatchObject({ kind: 'deny', reason: 'purpose_not_admitted' });
  });
  it('email remains usable', () => {
    expect(
      decideProviderOperation(
        mpesaRequest({
          catalogue_operation_id: 'communication.email.dispatch',
          provider: 'email_gateway',
          currency: null,
        }),
        [sms, email],
        NOW,
      ),
    ).toMatchObject({ kind: 'allow', decision_id: 'dec-email' });
  });
});

describe('FR-014 / US-73.6 evidence loss degrades one capability (BP-GATE-AC-001)', () => {
  it.each([
    ['missing', { evidence: [ev('account_contract')] }, 'evidence_missing'],
    [
      'revoked',
      {
        evidence: [
          ev('account_contract'),
          ev('callback_contract', { revoked: true }),
        ],
      },
      'evidence_revoked',
    ],
    [
      'contradicted',
      {
        evidence: [
          ev('account_contract'),
          ev('callback_contract', { contradicted: true }),
        ],
      },
      'evidence_contradicted',
    ],
  ])('%s evidence denies new effects', (_l, over, reason) => {
    expect(
      decideProviderOperation(mpesaRequest(), [mpesaDecision(over)], NOW),
    ).toMatchObject({ kind: 'deny', reason });
  });
  it('sandbox-only evidence on a live decision denies', () => {
    const d = mpesaDecision({ environment: 'live', status: 'LIVE_APPROVED' });
    expect(
      decideProviderOperation(
        mpesaRequest({ environment: 'live' }),
        [d],
        NOW,
        true,
      ),
    ).toMatchObject({ kind: 'deny', reason: 'evidence_sandbox_only' });
  });
  it('reconciliation of an already started effect stays reachable at least privilege', () => {
    const d = mpesaDecision({ evidence: [ev('account_contract')] });
    expect(
      decideProviderOperation(
        mpesaRequest({ reconciliation_of_started_effect: true }),
        [d],
        NOW,
      ),
    ).toEqual({
      kind: 'allow',
      decision_id: 'dec-mpesa',
      reconciliation_only: true,
    });
  });
});

describe('FR-020 binding change invalidates the decision (BP-BLUEPRINT-0442-AC-001)', () => {
  const d = mpesaDecision();
  it.each([
    ['account', { account_ref: 'new' }],
    ['currency', { currency: 'TZS' }],
    ['signing key', { signing_key_ref: 'key-2' }],
    ['API version', { product_version: 'daraja-v3' }],
  ])('a changed %s invalidates', (_l, change) => {
    expect(
      decisionsInvalidatedBy({ provider: 'mpesa', ...change }, [d]),
    ).toEqual(['dec-mpesa']);
  });
  it('an unchanged binding and another provider are untouched', () => {
    expect(
      decisionsInvalidatedBy(
        { provider: 'mpesa', account_ref: d.account_ref },
        [d],
      ),
    ).toEqual([]);
    expect(
      decisionsInvalidatedBy({ provider: 'mtn_momo', account_ref: 'x' }, [d]),
    ).toEqual([]);
  });
  it('an INVALIDATED decision denies until revalidated', () => {
    expect(
      decideProviderOperation(
        mpesaRequest(),
        [mpesaDecision({ status: 'INVALIDATED' })],
        NOW,
      ),
    ).toMatchObject({ kind: 'deny', reason: 'decision_invalidated' });
  });
});

describe('FR-021 a sandbox PASS, SDK or placeholder never yields ENABLED (BP-BLUEPRINT-0443-R01-AC-001)', () => {
  const facts = (
    decision: ProviderOperationDecision | null,
    enforced = false,
  ) => ({
    decision,
    release_authority_enforced: enforced,
    profile_admits_operation: enforced,
    now: NOW,
  });
  it('release authority is not enforced while ADR-007 is proposed', () => {
    expect(RELEASE_AUTHORITY_ENFORCED).toBe(false);
  });
  it('no decision (installed SDK / secret placeholder) is CANDIDATE', () => {
    expect(deriveOperationStatus(facts(null))).toBe('CANDIDATE');
  });
  it('a sandbox PASS is SANDBOX, never ENABLED', () => {
    expect(deriveOperationStatus(facts(mpesaDecision(), true))).toBe('SANDBOX');
  });
  it('a live-approved decision is LIVE_PENDING_RELEASE without the enforcer', () => {
    const live = mpesaDecision({
      environment: 'live',
      status: 'LIVE_APPROVED',
      // FR-013: an ENABLED operation names every matrix column.
      required_evidence: [...ENABLED_MATRIX_EVIDENCE],
      evidence: ENABLED_MATRIX_EVIDENCE.map((k) =>
        ev(k, { environment: 'live' }),
      ),
    });
    expect(deriveOperationStatus(facts(live))).toBe('LIVE_PENDING_RELEASE');
    expect(
      decideProviderOperation(
        mpesaRequest({ environment: 'live' }),
        [live],
        NOW,
      ),
    ).toMatchObject({ kind: 'deny', reason: 'release_authority_absent' });
    expect(deriveOperationStatus(facts(live, true))).toBe('ENABLED');
  });
});

describe('FR-015 an unapproved operation is unreachable despite an installed SDK (BP-BLUEPRINT-0019-R01-AC-001)', () => {
  it('an operation absent from the matrix is denied even when other operations are approved', () => {
    expect(
      decideProviderOperation(
        mpesaRequest({ catalogue_operation_id: 'auth.factor.sms_otp' }),
        [mpesaDecision()],
        NOW,
      ),
    ).toMatchObject({ kind: 'deny', reason: 'no_decision' });
  });
});

describe('FR-013 the matrix row carries every binding field', () => {
  it('a decision naming no required evidence is never current', () => {
    expect(
      decideProviderOperation(
        mpesaRequest(),
        [mpesaDecision({ required_evidence: [] })],
        NOW,
      ),
    ).toMatchObject({ kind: 'deny', reason: 'evidence_missing' });
  });
  it('a decision expired by valid_to denies', () => {
    expect(
      decideProviderOperation(
        mpesaRequest(),
        [mpesaDecision({ valid_to: PAST })],
        NOW,
      ),
    ).toMatchObject({ kind: 'deny', reason: 'decision_expired' });
  });
  it('a DISABLED kill switch denies', () => {
    expect(
      decideProviderOperation(
        mpesaRequest(),
        [mpesaDecision({ status: 'DISABLED' })],
        NOW,
      ),
    ).toMatchObject({ kind: 'deny', reason: 'decision_disabled' });
  });
});

/**
 * D2 anchors (Test Coverage Map, PRODUCT-D2-BPB-PROVIDER-CUSTODY): one case
 * per acceptance criterion, named `providerCustodyPolicy <AC> <title>`,
 * driving only the pure policy helpers.
 */
describe('providerCustodyPolicy', () => {
  it('BP-BLUEPRINT-0444-AC-001 OAuth state replayed under another browser, principal or redirect is refused', () => {
    const binding = {
      tenant_id: 't1',
      organization_id: 'org-1',
      principal_id: 'admin-a',
      provider: 'google_classroom',
      purpose: 'lms.roster.read',
      redirect_uri:
        'https://api.example.test/api/v1/integrations/oauth/callback',
      browser_binding: 'browser-a',
    };
    const record = buildStartRecord(binding, generateCeremonySecrets(), NOW);
    const ok = {
      tenant_id: 't1',
      principal_id: 'admin-a',
      redirect_uri: binding.redirect_uri,
      browser_binding: 'browser-a',
    };
    expect(verifyCallback(record, ok, NOW)).toBeNull();
    expect(
      verifyCallback(record, { ...ok, browser_binding: 'browser-b' }, NOW),
    ).toBe('browser');
    expect(
      verifyCallback(record, { ...ok, principal_id: 'admin-b' }, NOW),
    ).toBe('principal');
    expect(
      verifyCallback(
        record,
        { ...ok, redirect_uri: 'https://evil.example.test/cb' },
        NOW,
      ),
    ).toBe('redirect');
    // Single use: a consumed start record is never reusable.
    expect(verifyCallback({ ...record, consumed_at: NOW }, ok, NOW)).toBe(
      'consumed',
    );
    // The persisted record holds hashes only, never the raw state/browser.
    expect(JSON.stringify(record)).not.toContain('browser-a');
    expect(containsProviderSecret({ connected: true, provider: 'g' })).toBe(
      false,
    );
    expect(containsProviderSecret({ data: { access_token: 'x' } })).toBe(true);
    expect(containsProviderSecret({ refresh_token: 'x' })).toBe(true);
  });

  it('BP-BLUEPRINT-0445-AC-001 Browser-built authorization URLs and Bearer provider calls are removed', () => {
    // No browser-SDK exception is accepted, so no provider may be reached
    // from browser code with a delegated token.
    for (const provider of ['google_classroom', 'microsoft_teams', 'zoom']) {
      expect(browserSdkExceptionAdmits(provider)).toBe(false);
    }
    // Even a fully specified contract that would expose the delegated token
    // to the browser is refused.
    expect(
      browserSdkExceptionAdmits('zoom', [
        {
          provider: 'zoom',
          accepted_adr_ref: 'ADR-999',
          minimum_authority: ['meeting.read'],
          allowed_origin: 'https://portal.example.test',
          max_lifetime_seconds: 600,
          effect: 'read',
          recovery: 'revoke',
          exposes_delegated_token: true,
        },
      ]),
    ).toBe(false);
    // Browser-forwarded provider payloads that carry token fields are
    // detectable as untrusted secrets at any depth.
    expect(
      containsProviderSecret({ payload: { courses: [], id_token: 'x' } }),
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0446-AC-001 Staging overwrite cannot become a usable file', () => {
    expect(nextState('RESERVED', 'confirm')).toBe('QUARANTINED');
    expect(readable('QUARANTINED')).toBe(false);
    const confirmed = {
      state: 'QUARANTINED' as const,
      confirmed_hash: 'hash-approved',
      confirmed_version: 'etag-1',
    };
    // A staging overwrite changes the bytes (and version): refused.
    expect(
      promotionRefusal(
        confirmed,
        { sha256: 'hash-substituted', version: 'etag-2', immutable: true },
        true,
      ),
    ).toBe('hash_mismatch');
    // Same bytes but a mutable (still-issuable) address: refused.
    expect(
      promotionRefusal(
        confirmed,
        { sha256: 'hash-approved', version: 'etag-1', immutable: false },
        true,
      ),
    ).toBe('version_not_immutable');
    // Only the independently proved immutable promoted version is admitted.
    expect(
      promotionRefusal(
        confirmed,
        { sha256: 'hash-approved', version: 'etag-1', immutable: true },
        true,
      ),
    ).toBeNull();
    // Attachment of any non-USABLE object is refused (FILE_NOT_USABLE).
    for (const state of ['RESERVED', 'QUARANTINED', 'REJECTED'] as const) {
      expect(attachRefusal({ ...confirmed, state })).toBe(
        'transition_not_allowed',
      );
    }
    expect(attachRefusal({ ...confirmed, state: 'USABLE' })).toBeNull();
    expect(RESUMABLE_TRANSFER_AVAILABLE).toBe(false);
  });

  it('BP-BLUEPRINT-0447-AC-001 A resolved Supabase error is detected and retained', () => {
    // Only RETAINED, backend-callable functions with a server-derived tenant
    // gate and a stable release id are admitted; anything else fails closed.
    for (const reg of EDGE_FUNCTION_REGISTRY) {
      expect(reg.release_id).toMatch(/^EDGE\.[A-Z0-9_]+\.[A-Z0-9]+$/);
      expect(edgeInvocationAdmitted(reg.name, 'backend')).toBe(
        reg.retention === 'RETAINED',
      );
    }
    expect(edgeInvocationAdmitted('send-sms', 'backend')).toBe(true);
    expect(edgeInvocationAdmitted('mpesa-webhook', 'backend')).toBe(false);
    expect(edgeInvocationAdmitted('unknown-function', 'backend')).toBe(false);
    expect(edgeInvocationAdmitted('send-sms', 'provider:twilio')).toBe(false);
  });

  it('BP-GATE-AC-001 Missing or sandbox-only evidence disables only the dependent capability', () => {
    const missing = mpesaDecision({ evidence: [ev('account_contract')] });
    const card = mpesaDecision({
      id: 'dec-card',
      provider: 'card_gateway',
      account_ref: 'acct-1',
    });
    expect(
      decideProviderOperation(mpesaRequest(), [missing, card], NOW),
    ).toMatchObject({ kind: 'deny', reason: 'evidence_missing' });
    expect(
      decideProviderOperation(
        mpesaRequest({ provider: 'card_gateway', account_ref: 'acct-1' }),
        [missing, card],
        NOW,
      ),
    ).toMatchObject({ kind: 'allow', decision_id: 'dec-card' });
    expect(
      decideProviderOperation(
        mpesaRequest({ reconciliation_of_started_effect: true }),
        [missing],
        NOW,
      ),
    ).toMatchObject({ kind: 'allow', reconciliation_only: true });
  });

  it('BP-BLUEPRINT-0019-R01-AC-001 An unapproved operation is unreachable despite an installed SDK', () => {
    const approved = [mpesaDecision()];
    expect(
      decideProviderOperation(
        mpesaRequest({ catalogue_operation_id: 'auth.factor.sms_otp' }),
        approved,
        NOW,
      ),
    ).toMatchObject({ kind: 'deny', reason: 'no_decision' });
    const advertised = JSON.stringify(advertisedOperations(approved, NOW));
    expect(advertised).not.toContain('auth.factor.sms_otp');
  });

  it('BP-BLUEPRINT-0260-R01-AC-001 Sandbox merchant or expired callback contract blocks only that provider', () => {
    const expired = mpesaDecision({
      evidence: [
        ev('account_contract'),
        ev('callback_contract', { valid_to: PAST }),
      ],
    });
    const other = mpesaDecision({
      id: 'dec-card',
      provider: 'card_gateway',
      account_ref: 'acct-1',
    });
    expect(
      decideProviderOperation(mpesaRequest(), [expired, other], NOW),
    ).toMatchObject({ kind: 'deny', reason: 'evidence_expired' });
    expect(
      decideProviderOperation(
        mpesaRequest({ provider: 'card_gateway', account_ref: 'acct-1' }),
        [expired, other],
        NOW,
      ),
    ).toMatchObject({ kind: 'allow' });
  });

  it('BP-BLUEPRINT-0289-R02-AC-001 Expired SMS pricing blocks dispatch while email remains usable', () => {
    const sms = mpesaDecision({
      id: 'dec-sms',
      catalogue_operation_id: 'communication.sms.dispatch',
      provider: 'sms_gateway',
      currency: null,
      required_evidence: ['pricing', 'purpose_approval'],
      evidence: [ev('pricing', { valid_to: PAST }), ev('purpose_approval')],
      admitted_purposes: ['fee_reminder'],
    });
    const email = mpesaDecision({
      id: 'dec-email',
      catalogue_operation_id: 'communication.email.dispatch',
      provider: 'email_gateway',
      currency: null,
      required_evidence: ['account_contract'],
      evidence: [ev('account_contract')],
    });
    expect(
      decideProviderOperation(
        mpesaRequest({
          catalogue_operation_id: 'communication.sms.dispatch',
          provider: 'sms_gateway',
          currency: null,
          purpose: 'fee_reminder',
        }),
        [sms, email],
        NOW,
      ),
    ).toMatchObject({ kind: 'deny', reason: 'evidence_expired' });
    expect(
      decideProviderOperation(
        mpesaRequest({
          catalogue_operation_id: 'communication.email.dispatch',
          provider: 'email_gateway',
          currency: null,
        }),
        [sms, email],
        NOW,
      ),
    ).toMatchObject({ kind: 'allow', decision_id: 'dec-email' });
  });

  it('BP-BLUEPRINT-0343-R01-AC-001 M-Pesa sandbox success cannot enable MTN MoMo or another currency', () => {
    const approved = [mpesaDecision()];
    expect(
      decideProviderOperation(mpesaRequest(), approved, NOW),
    ).toMatchObject({ kind: 'allow' });
    const denied: Array<[Partial<ProviderOperationRequest>, string]> = [
      [{ provider: 'mtn_momo' }, 'no_decision'],
      [{ currency: 'UGX' }, 'currency_mismatch'],
      [{ account_ref: 'wrong-merchant' }, 'account_mismatch'],
      [
        { catalogue_operation_id: 'finance.refund.mobile_money' },
        'no_decision',
      ],
      [
        { catalogue_operation_id: 'finance.reconciliation.mobile_money' },
        'no_decision',
      ],
      [{ environment: 'live' }, 'environment_mismatch'],
    ];
    for (const [over, reason] of denied) {
      expect(
        decideProviderOperation(mpesaRequest(over), approved, NOW),
      ).toMatchObject({ kind: 'deny', reason });
    }
  });

  it('BP-BLUEPRINT-0441-AC-001 A provider named without a current contract stays a candidate', () => {
    expect(decideProviderOperation(mpesaRequest(), [], NOW)).toMatchObject({
      kind: 'deny',
      reason: 'no_decision',
    });
    const candidate = mpesaDecision({ status: 'CANDIDATE' });
    expect(advertisedOperations([candidate], NOW)).toEqual([]);
    expect(
      deriveOperationStatus({
        decision: null,
        release_authority_enforced: false,
        profile_admits_operation: false,
        now: NOW,
      }),
    ).toBe('CANDIDATE');
  });

  it('BP-BLUEPRINT-0442-AC-001 Changed account, currency, signing key or API version invalidates the decision', () => {
    const d = mpesaDecision();
    for (const change of [
      { account_ref: 'new' },
      { currency: 'TZS' },
      { signing_key_ref: 'key-2' },
      { product_version: 'daraja-v3' },
    ]) {
      expect(
        decisionsInvalidatedBy({ provider: 'mpesa', ...change }, [d]),
      ).toEqual(['dec-mpesa']);
    }
    expect(
      decideProviderOperation(
        mpesaRequest(),
        [mpesaDecision({ status: 'INVALIDATED' })],
        NOW,
      ),
    ).toMatchObject({ kind: 'deny', reason: 'decision_invalidated' });
  });

  it('BP-BLUEPRINT-0443-R01-AC-001 A sandbox pass or SDK placeholder cannot produce ENABLED', () => {
    expect(RELEASE_AUTHORITY_ENFORCED).toBe(false);
    const base = {
      release_authority_enforced: RELEASE_AUTHORITY_ENFORCED,
      profile_admits_operation: false,
      now: NOW,
    };
    expect(deriveOperationStatus({ ...base, decision: null })).toBe(
      'CANDIDATE',
    );
    expect(
      deriveOperationStatus({ ...base, decision: mpesaDecision() }),
    ).not.toBe('ENABLED');
    const live = mpesaDecision({
      environment: 'live',
      status: 'LIVE_APPROVED',
      evidence: [
        ev('account_contract', { environment: 'live' }),
        ev('callback_contract', { environment: 'live' }),
      ],
    });
    expect(deriveOperationStatus({ ...base, decision: live })).not.toBe(
      'ENABLED',
    );
    expect(
      decideProviderOperation(
        mpesaRequest({ environment: 'live' }),
        [live],
        NOW,
      ),
    ).toMatchObject({ kind: 'deny', reason: 'release_authority_absent' });
  });

  it('BP-BLUEPRINT-0448-AC-001 One approved M-Pesa collection leaves other operations denied', () => {
    const approved = [mpesaDecision()];
    for (const over of [
      { provider: 'airtel_money' },
      { provider: 'mtn_momo' },
      { provider: 'card_gateway' },
      { catalogue_operation_id: 'finance.payout.mobile_money' },
    ] as Array<Partial<ProviderOperationRequest>>) {
      expect(
        decideProviderOperation(mpesaRequest(over), approved, NOW),
      ).toMatchObject({ kind: 'deny', reason: 'no_decision' });
    }
    expect(
      decideProviderOperation(mpesaRequest({ currency: 'TZS' }), approved, NOW),
    ).toMatchObject({ kind: 'deny', reason: 'currency_mismatch' });
  });
});
