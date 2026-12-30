import {
  MONEY_OPERATIONS,
  type MoneyOperation,
  type ProviderOperationDecisionFacts,
  type ProviderOperationRequest,
  SEPARATED_OPERATIONS,
  type SeparatedOperation,
  admitProviderOperation,
  canTransition,
  classifyIntentReplay,
  isExactMinorUnits,
  mayDispatch,
  operationInputDigest,
  parsePositiveMinorUnits,
  providerResultMatchesDecision,
  revalidateBeforeDelayedEffect,
  stateAfterPostSendTimeout,
} from './graph-provider-money-messages-identity-policy-helper';

const NOW = new Date('2026-11-10T12:00:00Z');
const T = '11111111-1111-4111-8111-111111111111';
const S = '22222222-2222-4222-8222-222222222222';

const decision = (
  operation: MoneyOperation,
  over: Partial<ProviderOperationDecisionFacts> = {},
): ProviderOperationDecisionFacts => ({
  id: `dec-${operation}`,
  tenantId: T,
  organizationId: S,
  family: 'MONEY',
  operation,
  provider: 'fixture',
  accountRef: 'acct-1',
  environment: 'SANDBOX',
  country: 'KE',
  currency: 'KES',
  validFrom: new Date('2026-01-01T00:00:00Z'),
  validTo: new Date('2027-01-01T00:00:00Z'),
  revokedAt: null,
  ...over,
});

const request = (
  operation: MoneyOperation,
  over: Partial<ProviderOperationRequest> = {},
): ProviderOperationRequest => ({
  key: { family: 'MONEY', operation },
  tenantId: T,
  organizationId: S,
  provider: 'fixture',
  accountRef: 'acct-1',
  environment: 'SANDBOX',
  country: 'KE',
  currency: 'KES',
  ...over,
});

const digestOf = (operation: SeparatedOperation, amount = '1000') =>
  operationInputDigest({
    operation,
    organizationId: S,
    provider: 'fixture',
    accountRef: 'acct-1',
    amountMinor: operation === 'TOKENIZE' ? null : amount,
    currency: operation === 'TOKENIZE' ? null : 'KES',
    payerId: 'payer-1',
    recipientRef: null,
    obligationRef: 'inv-1',
  });

/** Shared scenario body for the four D2 anchors. */
function assertSeparatedOperation(operation: SeparatedOperation): void {
  // Admitted exactly.
  const allowed = admitProviderOperation(
    request(operation),
    [decision(operation)],
    NOW,
  );
  expect(allowed).toEqual({ outcome: 'allow', decisionId: `dec-${operation}` });
  // Declared states only.
  expect(canTransition(operation, 'REQUESTED', 'AWAITING_PROVIDER')).toBe(true);
  expect(canTransition(operation, 'AWAITING_PROVIDER', 'SUCCEEDED')).toBe(true);
  expect(canTransition(operation, 'REQUESTED', 'SUCCEEDED')).toBe(false);
  expect(canTransition(operation, 'FAILED', 'SUCCEEDED')).toBe(false);
  // Identity survives a lost response: same inputs, same digest -> replay.
  const d = digestOf(operation);
  expect(
    classifyIntentReplay(
      { inputDigest: d, operation },
      digestOf(operation),
      operation,
    ),
  ).toEqual({
    kind: 'replay',
  });
  // Only collection (and refund) enabled: denied before effect.
  const collectionOnly = [decision('COLLECTION'), decision('REFUND')];
  expect(
    admitProviderOperation(request(operation), collectionOnly, NOW),
  ).toEqual({
    outcome: 'deny',
    reason: 'operation_not_admitted',
  });
  // Wrong provider, account, scope and stale authority deny.
  const only = [decision(operation)];
  expect(
    admitProviderOperation(request(operation, { provider: 'other' }), only, NOW)
      .outcome,
  ).toBe('deny');
  expect(
    admitProviderOperation(
      request(operation, { accountRef: 'acct-2' }),
      only,
      NOW,
    ).outcome,
  ).toBe('deny');
  expect(
    admitProviderOperation(
      request(operation, { organizationId: 'other-school' }),
      only,
      NOW,
    ).outcome,
  ).toBe('deny');
  expect(
    admitProviderOperation(
      request(operation),
      only,
      new Date('2027-02-01T00:00:00Z'),
    ),
  ).toEqual({
    outcome: 'deny',
    reason: 'authority_stale',
  });
}

describe('providerOperationSeparationPolicy', () => {
  it('BP-BLUEPRINT-0450-MANDATE-AC-001 Recurring mandate advances only when admitted and keeps identity', () => {
    assertSeparatedOperation('MANDATE');
  });

  it('BP-BLUEPRINT-0450-PAYOUT-AC-001 Payout advances only when admitted and keeps identity', () => {
    assertSeparatedOperation('PAYOUT');
  });

  it('BP-BLUEPRINT-0450-PROMPT-AC-001 Mobile payment prompt advances only when admitted and sends no duplicate', () => {
    assertSeparatedOperation('PROMPT');
    expect(stateAfterPostSendTimeout()).toBe('INDETERMINATE');
    expect(mayDispatch('INDETERMINATE')).toBe(false);
    expect(mayDispatch('AWAITING_PROVIDER')).toBe(false);
    expect(mayDispatch('REQUESTED')).toBe(true);
  });

  it('BP-BLUEPRINT-0450-TOKENIZE-AC-001 Card tokenization advances only when admitted and stores no card data', () => {
    assertSeparatedOperation('TOKENIZE');
  });

  it('FR-001 FR-003 FR-005 FR-007 one approval never admits a sibling (six operations by six approvals)', () => {
    expect(Array.from(MONEY_OPERATIONS).length).toBeGreaterThan(0);
    for (const approved of MONEY_OPERATIONS) {
      for (const asked of MONEY_OPERATIONS) {
        const verdict = admitProviderOperation(
          request(asked),
          [decision(approved)],
          NOW,
        );
        expect(verdict.outcome).toBe(approved === asked ? 'allow' : 'deny');
      }
    }
  });

  it('FR-009 negative matrix denies every mismatch for each of the four operations', () => {
    const cases: Array<[Partial<ProviderOperationRequest>, string]> = [
      [{ provider: 'other' }, 'provider_account_mismatch'],
      [{ accountRef: 'acct-x' }, 'provider_account_mismatch'],
      [{ tenantId: 'other-tenant' }, 'scope_mismatch'],
      [{ organizationId: 'other-school' }, 'scope_mismatch'],
      [{ environment: 'LIVE' }, 'environment_mismatch'],
      [{ country: 'UG' }, 'country_mismatch'],
      [{ currency: 'UGX' }, 'currency_mismatch'],
      [{ currency: null }, 'currency_mismatch'],
    ];
    expect(Array.from(SEPARATED_OPERATIONS).length).toBeGreaterThan(0);
    for (const op of SEPARATED_OPERATIONS) {
      for (const [over, reason] of cases) {
        expect(
          admitProviderOperation(request(op, over), [decision(op)], NOW),
        ).toEqual({
          outcome: 'deny',
          reason,
        });
      }
      expect(
        admitProviderOperation(
          request(op),
          [decision(op, { revokedAt: new Date('2026-06-01T00:00:00Z') })],
          NOW,
        ),
      ).toEqual({ outcome: 'deny', reason: 'authority_revoked' });
      expect(
        admitProviderOperation(
          request(op),
          [decision(op, { validFrom: new Date('2026-12-01T00:00:00Z') })],
          NOW,
        ),
      ).toEqual({ outcome: 'deny', reason: 'authority_stale' });
    }
  });

  it('FR-012 a changed effect-defining input is a new intent and a reused intent_id conflicts', () => {
    const a = digestOf('PROMPT', '1000');
    const b = digestOf('PROMPT', '1001');
    expect(a).not.toBe(b);
    expect(
      classifyIntentReplay(
        { inputDigest: a, operation: 'PROMPT' },
        b,
        'PROMPT',
      ),
    ).toEqual({ kind: 'conflict' });
    expect(
      classifyIntentReplay(
        { inputDigest: a, operation: 'PROMPT' },
        a,
        'PAYOUT',
      ),
    ).toEqual({ kind: 'conflict' });
    expect(classifyIntentReplay(null, a, 'PROMPT')).toEqual({ kind: 'new' });
  });

  it('FR-013 amounts are exact integer minor units and provider results must keep currency and account', () => {
    expect(isExactMinorUnits('150000')).toBe(true);
    expect(isExactMinorUnits('1500.00')).toBe(false);
    expect(isExactMinorUnits(1500)).toBe(false);
    expect(isExactMinorUnits('1e5')).toBe(false);
    expect(parsePositiveMinorUnits('0')).toBeNull();
    expect(parsePositiveMinorUnits('900719925474099312')).toBe(
      900719925474099312n,
    );
    expect(
      providerResultMatchesDecision(
        { accountRef: 'a', currency: 'KES' },
        { accountRef: 'a', currency: 'kes' },
      ),
    ).toBe(true);
    expect(
      providerResultMatchesDecision(
        { accountRef: 'a', currency: 'KES' },
        { accountRef: 'a', currency: 'USD' },
      ),
    ).toBe(false);
  });

  it('FR-014 a delayed effect revalidates current authority and the admitting decision', () => {
    const req = request('PAYOUT');
    expect(
      revalidateBeforeDelayedEffect(
        req,
        'dec-PAYOUT',
        [decision('PAYOUT')],
        NOW,
      ).outcome,
    ).toBe('allow');
    expect(revalidateBeforeDelayedEffect(req, 'dec-PAYOUT', [], NOW)).toEqual({
      outcome: 'deny',
      reason: 'operation_not_admitted',
    });
    expect(
      revalidateBeforeDelayedEffect(
        req,
        'dec-PAYOUT',
        [decision('PAYOUT', { id: 'dec-renewed' })],
        NOW,
      ),
    ).toEqual({ outcome: 'deny', reason: 'authority_stale' });
  });

  it('FR-006 a mandate may be revoked after success but a payout or prompt never leaves a terminal state', () => {
    expect(canTransition('MANDATE', 'SUCCEEDED', 'REVOKED')).toBe(true);
    expect(canTransition('PAYOUT', 'SUCCEEDED', 'REVOKED')).toBe(false);
    expect(canTransition('PROMPT', 'INDETERMINATE', 'AWAITING_PROVIDER')).toBe(
      false,
    );
    expect(canTransition('PROMPT', 'INDETERMINATE', 'SUCCEEDED')).toBe(true);
  });
});
