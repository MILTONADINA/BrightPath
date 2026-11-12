import {
  ProviderOperationDecision,
  ProviderOperationRequest,
  ProviderEvidence,
  advertisedOperations,
  decideProviderOperation,
  decisionsInvalidatedBy,
  deriveOperationStatus,
  RELEASE_AUTHORITY_ENFORCED,
} from './graph-provider-custody-policy-helper';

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
      evidence: [
        ev('account_contract', { environment: 'live' }),
        ev('callback_contract', { environment: 'live' }),
      ],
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
