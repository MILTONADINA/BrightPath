import { PROTECTED_REFERENCE } from '../../common/connector-text.helper';
import { decisionReplayView } from './operation-decision-rows.helper';

/** FR-033 (J196): an answer stored before the rule is masked on replay, as stored by the response interceptor. */
describe('a stored decision answer on replay', () => {
  const old = {
    id: 'decision',
    account_ref: '123456789012',
    product_version: '4111 1111 1111 1111',
    revocation_reason: 'moved to 12345678',
    drafted_by: 'a person',
    revoked_by: 'another person',
  };
  const masked = {
    id: 'decision',
    account_ref: PROTECTED_REFERENCE,
    product_version: PROTECTED_REFERENCE,
    revocation_reason: PROTECTED_REFERENCE,
  };

  it('masks the enveloped and the bare body alike', async () => {
    await expect(
      decisionReplayView(undefined as never, 'tenant', {
        success: true,
        data: old,
      }),
    ).resolves.toEqual({ success: true, data: masked });
    await expect(
      decisionReplayView(undefined as never, 'tenant', old),
    ).resolves.toEqual(masked);
  });

  it('leaves an answer that holds no decision as it is', async () => {
    for (const body of [null, 'x', { success: false }, { data: null }])
      await expect(
        decisionReplayView(undefined as never, 'tenant', body),
      ).resolves.toEqual(body);
  });
});
