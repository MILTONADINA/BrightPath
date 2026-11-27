import {
  deriveServerAudience,
  evaluateMerchantBindingApproval,
  evaluatePaymentInitiation,
  type MerchantBindingApprovalFacts,
  type PaymentInitiationFacts,
} from './graph-institution-model-authority-policy-helper';

describe('institution model authority remaining refusals', () => {
  it('refuses an audience when the author holds compose authority in no leaf', () => {
    expect(
      deriveServerAudience({
        clientSuppliedRecipients: false,
        authorizedLeafIds: [],
        purposeId: 'purpose-1',
        channel: 'push',
        consents: [],
      }),
    ).toEqual({ allowed: false, refusal: 'no_authorized_leaf', audience: [] });
  });

  const approval = (
    over: Partial<MerchantBindingApprovalFacts>,
  ): MerchantBindingApprovalFacts => ({
    authoritySource: 'merchant_binding_capability',
    approverGranted: true,
    approverId: 'approver-1',
    providerOperationAdmitted: true,
    binding: {
      state: 'proposed',
      revoked: false,
      proposedBy: 'proposer-1',
      bindingDigest: 'digest-1',
      digestIntact: true,
    },
    reviewedDigest: 'digest-1',
    ownerVerified: true,
    ownerVerificationRef: 'owner-ref-1',
    ...over,
  });

  it('refuses an approver without the exact-leaf grant and a missing binding', () => {
    expect(
      evaluateMerchantBindingApproval(approval({ approverGranted: false })),
    ).toEqual({
      allowed: false,
      refusal: 'approver_not_granted',
    });
    expect(
      evaluateMerchantBindingApproval(approval({ binding: null })),
    ).toEqual({
      allowed: false,
      refusal: 'binding_not_found',
    });
    expect(evaluateMerchantBindingApproval(approval({}))).toEqual({
      allowed: true,
      refusal: null,
    });
  });

  const initiation = (
    over: Partial<NonNullable<PaymentInitiationFacts['binding']>>,
    at: Date,
  ): PaymentInitiationFacts => ({
    organizationIsLeaf: true,
    binding: {
      bindingId: 'binding-1',
      organizationId: 'org-1',
      providerOperationId: 'op-1',
      environment: 'sandbox',
      merchantOwnerRef: 'owner-1',
      merchantAccountRef: 'account-1',
      bindingDigest: 'digest-1',
      state: 'active',
      revokedAt: null,
      effectiveFrom: new Date('2026-01-01T00:00:00Z'),
      effectiveTo: new Date('2026-06-01T00:00:00Z'),
      digestIntact: true,
      ...over,
    },
    request: {
      organizationId: 'org-1',
      bindingId: 'binding-1',
      providerOperationId: 'op-1',
      environment: 'sandbox',
      merchantAccountRef: 'account-1',
    },
    at,
  });

  it('refuses a binding that is not yet effective or already expired', () => {
    expect(
      evaluatePaymentInitiation(
        initiation({}, new Date('2025-12-31T23:59:59Z')),
      ),
    ).toMatchObject({
      allowed: false,
      refusal: 'binding_not_effective',
      identity: null,
    });
    expect(
      evaluatePaymentInitiation(
        initiation({}, new Date('2026-06-01T00:00:00Z')),
      ),
    ).toMatchObject({
      allowed: false,
      refusal: 'binding_expired',
      identity: null,
    });
    expect(
      evaluatePaymentInitiation(
        initiation({}, new Date('2026-03-01T00:00:00Z')),
      ),
    ).toMatchObject({ allowed: true, refusal: null });
  });
});
