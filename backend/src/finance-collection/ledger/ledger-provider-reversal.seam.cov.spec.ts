import { ErrorCode } from '../../common/errors/error-codes';
import { DenyAllProviderReversalEvidenceVerifier } from './ledger-provider-reversal.seam';

describe('deny-all provider reversal verifier', () => {
  it('rejects every raw payload', async () => {
    await expect(
      new DenyAllProviderReversalEvidenceVerifier().verify(),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_PROVIDER_EVIDENCE_REQUIRED,
    });
  });
});
