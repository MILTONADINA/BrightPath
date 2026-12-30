import { assertPaymentInitiationBinding } from './organization-merchant-binding.helper';

const request = {
  tenantId: 'tenant-1',
  organizationId: 'sch',
  bindingId: 'bind',
  providerOperationId: 'fees.collect',
  environment: 'sandbox',
  merchantAccountRef: 'acct',
};

function db(row: Record<string, unknown> | null) {
  return {
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: 'sch' }) },
    merchant_bindings: { findFirst: jest.fn().mockResolvedValue(row) },
  };
}

describe('payment initiation binding denials', () => {
  it('denies a binding that is missing, inactive, or not yet effective', async () => {
    await expect(
      assertPaymentInitiationBinding(db(null) as never, request),
    ).rejects.toBeDefined();
    await expect(
      assertPaymentInitiationBinding(
        db({ state: 'proposed', revoked_at: null }) as never,
        request,
      ),
    ).rejects.toBeDefined();
    await expect(
      assertPaymentInitiationBinding(
        db({
          state: 'active',
          revoked_at: null,
          effective_from: null,
        }) as never,
        request,
      ),
    ).rejects.toBeDefined();
  });
});
