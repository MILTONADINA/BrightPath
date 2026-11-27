import { storedMerchantIdentity } from './merchant-initiation-binding.guard';

describe('stored merchant identity', () => {
  it('returns null when the identity object is missing or incomplete', () => {
    expect(storedMerchantIdentity(null)).toBeNull();
    expect(storedMerchantIdentity({ merchant_identity: null })).toBeNull();
    expect(
      storedMerchantIdentity({ merchant_identity: { binding_id: 'b' } }),
    ).toBeNull();
  });
});
