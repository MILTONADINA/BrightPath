import {
  ENABLED_MATRIX_EVIDENCE,
  advertisedOperations,
  decideProviderOperation,
  deriveOperationStatus,
  type ProviderOperationDecision,
  type ProviderOperationRequest,
} from './graph-provider-custody-policy-helper';

const NOW = new Date('2026-11-10T12:00:00Z');
const LATER = new Date('2027-11-10T12:00:00Z');
const PAST = new Date('2026-01-01T00:00:00Z');
const ev = (kind: string, environment: 'sandbox' | 'live' = 'live') =>
  ({
    kind,
    digest: `sha256:${kind}`,
    environment,
    valid_to: LATER,
    revoked: false,
  }) as never;
const decision = (
  over: Partial<ProviderOperationDecision> = {},
): ProviderOperationDecision => ({
  id: 'dec-1',
  catalogue_operation_id: 'finance.collection.mobile_money',
  provider: 'mpesa',
  product_version: 'daraja-v1',
  country: 'KE',
  currency: 'KES',
  account_ref: 'shortcode',
  signing_key_ref: 'key-1',
  environment: 'live',
  status: 'LIVE_APPROVED',
  valid_from: PAST,
  valid_to: LATER,
  required_evidence: ['account_contract'],
  evidence: [ev('account_contract')],
  ...over,
});
const request = (): ProviderOperationRequest => ({
  catalogue_operation_id: 'finance.collection.mobile_money',
  provider: 'mpesa',
  product_version: 'daraja-v1',
  country: 'KE',
  currency: 'KES',
  account_ref: 'shortcode',
  signing_key_ref: 'key-1',
  environment: 'live',
});
const facts = (d: ProviderOperationDecision | null) => ({
  decision: d,
  release_authority_enforced: true,
  profile_admits_operation: true,
  now: NOW,
});

describe('provider custody policy coverage gaps', () => {
  it('denies a decision that is not yet valid', () => {
    expect(
      decideProviderOperation(
        request(),
        [decision({ valid_from: LATER })],
        NOW,
      ),
    ).toMatchObject({
      kind: 'deny',
      reason: 'decision_not_yet_valid',
    });
  });

  it('derives DISABLED for a disabled decision', () => {
    expect(deriveOperationStatus(facts(decision({ status: 'DISABLED' })))).toBe(
      'DISABLED',
    );
  });

  it('advertises only operations whose derived status is ENABLED under an enforcing release authority', () => {
    const live = decision({
      required_evidence: [...ENABLED_MATRIX_EVIDENCE],
      evidence: ENABLED_MATRIX_EVIDENCE.map((k) => ev(k)),
    });
    const disabled = decision({
      id: 'd2',
      status: 'DISABLED',
      catalogue_operation_id: 'other.op',
    });
    expect(advertisedOperations([live, disabled], NOW, true)).toEqual([
      'finance.collection.mobile_money',
    ]);
    expect(advertisedOperations([live, disabled], NOW, false)).toEqual([]);
  });
});
