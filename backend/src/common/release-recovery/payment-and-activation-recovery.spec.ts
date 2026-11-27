import {
  decideInitiatedPaymentRecovery,
  RECONCILIATION_ACTIONS,
  type ExistingInitiatedPayment,
  type PaymentRecoveryContext,
  type PaymentRecoveryRequest,
} from './initiated-payment-reconciliation.helper';
import {
  reconcileLostActivationResponse,
  type LostActivationObservation,
  type LostActivationRequest,
} from './lost-activation.helper';

const OP = 'payments.reconcile';
const payment = (
  o: Partial<ExistingInitiatedPayment> = {},
): ExistingInitiatedPayment => ({
  payment_id: 'pay-1',
  intent_id: 'int-1',
  tenant_id: 't1',
  school_id: 's1',
  status: 'PENDING_PROVIDER',
  admitted_at: '2026-06-01T10:00:00Z',
  ...o,
});
const reconcile = (o: Record<string, unknown> = {}) =>
  ({
    kind: 'RECONCILE_INITIATED_PAYMENT',
    operation_id: OP,
    payment_id: 'pay-1',
    intent_id: 'int-1',
    tenant_id: 't1',
    school_id: 's1',
    action: 'QUERY_PROVIDER_STATUS',
    ...o,
  }) as PaymentRecoveryRequest;
const ctx = (
  o: Partial<PaymentRecoveryContext> = {},
): PaymentRecoveryContext => ({
  condition: 'PROFILE_REVOKED',
  fence_at: '2026-06-01T12:00:00Z',
  existing_payment: payment(),
  authorized_reconciliation_operation_ids: [OP],
  ...o,
});
const verdict = (r: PaymentRecoveryRequest, c: PaymentRecoveryContext) => {
  const d = decideInitiatedPaymentRecovery(r, c);
  return d.outcome === 'DENIED' ? d.refusal : d.outcome;
};

describe('decideInitiatedPaymentRecovery (only a narrow reconciliation of an EXISTING payment survives the fence)', () => {
  it('allows reconciling an open payment admitted before the fence, creating no new effect', () => {
    expect(decideInitiatedPaymentRecovery(reconcile(), ctx())).toEqual({
      outcome: 'RECONCILIATION_ALLOWED',
      payment_id: 'pay-1',
      intent_id: 'int-1',
      action: 'QUERY_PROVIDER_STATUS',
      creates_new_effect: false,
      new_effect_id: null,
    });
    for (const action of RECONCILIATION_ACTIONS)
      expect(verdict(reconcile({ action }), ctx())).toBe(
        'RECONCILIATION_ALLOWED',
      );
    for (const status of ['INITIATED', 'PENDING_PROVIDER'] as const) {
      expect(
        verdict(reconcile(), ctx({ existing_payment: payment({ status }) })),
      ).toBe('RECONCILIATION_ALLOWED');
    }
  });
  it('while authority is healthy this helper decides nothing', () => {
    expect(verdict(reconcile(), ctx({ condition: 'ACTIVE' }))).toBe(
      'DEFER_TO_ORDINARY_ADMISSION',
    );
    expect(
      verdict(
        { kind: 'NEW_BUSINESS_EFFECT', operation_id: 'x' },
        ctx({ condition: 'ACTIVE' }),
      ),
    ).toBe('DEFER_TO_ORDINARY_ADMISSION');
  });
  it('malformed requests and contexts are refused first', () => {
    expect(verdict(null as never, ctx())).toBe('REQUEST_MALFORMED');
    expect(verdict(reconcile(), null as never)).toBe('REQUEST_MALFORMED');
    expect(verdict(reconcile({ operation_id: '' }), ctx())).toBe(
      'REQUEST_MALFORMED',
    );
    for (const field of ['payment_id', 'intent_id', 'tenant_id', 'school_id']) {
      expect(verdict(reconcile({ [field]: '' }), ctx())).toBe(
        'REQUEST_MALFORMED',
      );
    }
  });
  it.each([
    'OPERATION_METADATA_REMOVED',
    'PROFILE_REVOKED',
    'PROFILE_SUSPENDED',
    'CONTROL_PLANE_UNAVAILABLE',
  ] as const)('under %s every new business effect is denied', (condition) => {
    expect(
      verdict(
        { kind: 'NEW_BUSINESS_EFFECT', operation_id: 'payments.charge' },
        ctx({ condition }),
      ),
    ).toBe('NEW_BUSINESS_EFFECT_DENIED');
  });
  it('the reconciliation operation must be catalogued; the default allowlist is empty', () => {
    expect(
      verdict(
        reconcile(),
        ctx({ authorized_reconciliation_operation_ids: undefined }),
      ),
    ).toBe('RECONCILIATION_OPERATION_NOT_AUTHORIZED');
    expect(
      verdict(
        reconcile(),
        ctx({ authorized_reconciliation_operation_ids: [] }),
      ),
    ).toBe('RECONCILIATION_OPERATION_NOT_AUTHORIZED');
    expect(verdict(reconcile({ operation_id: 'payments.charge' }), ctx())).toBe(
      'RECONCILIATION_OPERATION_NOT_AUTHORIZED',
    );
  });
  it('only the five reconciliation actions exist; initiating a charge is not one', () => {
    expect(verdict(reconcile({ action: 'INITIATE_CHARGE' }), ctx())).toBe(
      'RECONCILIATION_ACTION_NOT_ALLOWED',
    );
    expect(verdict(reconcile({ action: undefined }), ctx())).toBe(
      'RECONCILIATION_ACTION_NOT_ALLOWED',
    );
  });
  it('the payment must exist and match identity, tenant and school', () => {
    expect(verdict(reconcile(), ctx({ existing_payment: null }))).toBe(
      'PAYMENT_NOT_FOUND',
    );
    expect(
      verdict(
        reconcile(),
        ctx({ existing_payment: payment({ payment_id: 'pay-2' }) }),
      ),
    ).toBe('PAYMENT_IDENTITY_MISMATCH');
    expect(
      verdict(
        reconcile(),
        ctx({ existing_payment: payment({ intent_id: 'int-2' }) }),
      ),
    ).toBe('PAYMENT_IDENTITY_MISMATCH');
    expect(
      verdict(
        reconcile(),
        ctx({ existing_payment: payment({ tenant_id: 't2' }) }),
      ),
    ).toBe('PAYMENT_SCOPE_MISMATCH');
    expect(
      verdict(
        reconcile(),
        ctx({ existing_payment: payment({ school_id: 's2' }) }),
      ),
    ).toBe('PAYMENT_SCOPE_MISMATCH');
  });
  it('a final payment is never reconciled again', () => {
    for (const status of ['SETTLED', 'FAILED', 'CANCELLED'] as const) {
      expect(
        verdict(reconcile(), ctx({ existing_payment: payment({ status }) })),
      ).toBe('PAYMENT_ALREADY_FINAL');
    }
  });
  it('an unknown fence or admission instant fails closed; a payment admitted at or after the fence is a new effect', () => {
    expect(verdict(reconcile(), ctx({ fence_at: null }))).toBe('FENCE_UNKNOWN');
    expect(verdict(reconcile(), ctx({ fence_at: 'soon' }))).toBe(
      'FENCE_UNKNOWN',
    );
    expect(
      verdict(
        reconcile(),
        ctx({ existing_payment: payment({ admitted_at: 'whenever' }) }),
      ),
    ).toBe('FENCE_UNKNOWN');
    expect(
      verdict(
        reconcile(),
        ctx({
          existing_payment: payment({ admitted_at: '2026-06-01T12:00:00Z' }),
        }),
      ),
    ).toBe('PAYMENT_ADMITTED_AFTER_FENCE');
    expect(
      verdict(
        reconcile(),
        ctx({
          existing_payment: payment({ admitted_at: '2026-06-01T12:00:01Z' }),
        }),
      ),
    ).toBe('PAYMENT_ADMITTED_AFTER_FENCE');
  });
});

describe('reconcileLostActivationResponse (a lost response is looked up, never repeated)', () => {
  const req = (
    o: Partial<LostActivationRequest> = {},
  ): LostActivationRequest => ({
    intent_id: 'int-1',
    profile_id: 'prof-1',
    prior_state: 'STAGED',
    requested_state: 'ENABLED',
    ...o,
  });
  const obs = (
    o: Partial<LostActivationObservation> = {},
  ): LostActivationObservation => ({
    profile_id: 'prof-1',
    committed_state: 'ENABLED',
    last_transition_intent_id: 'int-1',
    last_effect_id: 'eff-1',
    intent_in_flight: false,
    ...o,
  });
  const reason = (
    r: LostActivationRequest,
    o: LostActivationObservation | null | undefined,
  ) => {
    const v = reconcileLostActivationResponse(r, o);
    expect(v.reapply_transition).toBe(false);
    return v.outcome === 'INDETERMINATE' ? v.reason : v.outcome;
  };

  it('resolves to the new state when this intent committed it, carrying the effect id', () => {
    expect(reconcileLostActivationResponse(req(), obs())).toEqual({
      outcome: 'RESOLVED_NEW_STATE',
      committed_state: 'ENABLED',
      effect_id: 'eff-1',
      reapply_transition: false,
    });
  });
  it('resolves to the prior state when nothing of ours committed', () => {
    expect(
      reconcileLostActivationResponse(
        req(),
        obs({ committed_state: 'STAGED', last_transition_intent_id: 'other' }),
      ),
    ).toEqual({
      outcome: 'RESOLVED_PRIOR_STATE',
      committed_state: 'STAGED',
      reapply_transition: false,
    });
    expect(
      reason(
        req(),
        obs({ committed_state: 'STAGED', last_transition_intent_id: null }),
      ),
    ).toBe('RESOLVED_PRIOR_STATE');
  });
  it.each([
    ['null request', null],
    ['blank intent', { intent_id: ' ' }],
    ['blank profile', { profile_id: '' }],
    ['unknown prior state', { prior_state: 'LIMBO' }],
    ['unknown requested state', { requested_state: 'LIMBO' }],
  ])('a malformed request (%s) is indeterminate', (_n, patch) => {
    const r = patch === null ? null : { ...req(), ...patch };
    expect(reason(r as never, obs())).toBe('REQUEST_MALFORMED');
  });
  it('a request for an illegal transition is indeterminate and never consults the record', () => {
    expect(
      reason(
        req({ prior_state: 'REVOKED', requested_state: 'ENABLED' }),
        obs(),
      ),
    ).toBe('ILLEGAL_TRANSITION_REQUESTED');
    expect(
      reason(
        req({ prior_state: 'DISABLED', requested_state: 'ENABLED' }),
        null,
      ),
    ).toBe('ILLEGAL_TRANSITION_REQUESTED');
  });
  it('an unreadable record is never a healthy answer', () => {
    expect(reason(req(), null)).toBe('RECORD_UNAVAILABLE');
    expect(reason(req(), undefined)).toBe('RECORD_UNAVAILABLE');
    expect(reason(req(), obs({ committed_state: 'LIMBO' as never }))).toBe(
      'RECORD_UNAVAILABLE',
    );
  });
  it('another profile, an in-flight (or unreported) intent, and foreign commits are indeterminate', () => {
    expect(reason(req(), obs({ profile_id: 'prof-2' }))).toBe(
      'PROFILE_MISMATCH',
    );
    expect(reason(req(), obs({ intent_in_flight: true }))).toBe(
      'TRANSITION_IN_FLIGHT',
    );
    expect(reason(req(), obs({ intent_in_flight: undefined as never }))).toBe(
      'TRANSITION_IN_FLIGHT',
    );
    expect(reason(req(), obs({ last_transition_intent_id: 'other' }))).toBe(
      'COMMITTED_BY_OTHER_INTENT',
    );
  });
  it('a committed new state without a receipt is indeterminate', () => {
    expect(reason(req(), obs({ last_effect_id: null }))).toBe(
      'RECEIPT_MISSING',
    );
    expect(reason(req(), obs({ last_effect_id: '' }))).toBe('RECEIPT_MISSING');
  });
  it('a prior state claimed by our own intent, or an unrelated state, is unexpected', () => {
    expect(reason(req(), obs({ committed_state: 'STAGED' }))).toBe(
      'UNEXPECTED_COMMITTED_STATE',
    );
    expect(reason(req(), obs({ committed_state: 'SUSPENDED' }))).toBe(
      'UNEXPECTED_COMMITTED_STATE',
    );
  });
});
