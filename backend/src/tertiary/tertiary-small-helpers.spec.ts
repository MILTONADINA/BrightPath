import { ErrorCode } from '../common/errors/error-codes';
import { REGISTRATION_REFUSALS } from './tertiary-ceremony-registration.helper';
import { policyUnusable } from './tertiary-policy-narrow.helper';
import { UnconfiguredIssuerSigner } from './tertiary-ports';
import { unwrapWrite } from '../tertiary-attendance/tertiary-attendance-capture-flow.helper';

describe('tertiary refusal and port helpers', () => {
  it('maps each non-ok ceremony registration verdict to its registered refusal', () => {
    expect(REGISTRATION_REFUSALS.full()).toMatchObject({
      code: ErrorCode.TERTIARY_CAPACITY_FULL,
    });
    expect(REGISTRATION_REFUSALS.audience()).toMatchObject({
      code: ErrorCode.TERTIARY_AUDIENCE_MISMATCH,
    });
    expect(REGISTRATION_REFUSALS.closed().message).toMatch(/closed/);
    expect(REGISTRATION_REFUSALS.superseded().message).toMatch(/replaced/);
  });

  it('names the unusable policy in the refusal details', () => {
    const e = policyUnusable('award');
    expect(e).toMatchObject({ code: ErrorCode.TERTIARY_POLICY_INVALID });
    expect(e.message).toBe('The award policy is not usable');
  });

  it('an unconfigured issuer cannot sign or give a reference and reports unknown status', async () => {
    const signer = new UnconfiguredIssuerSigner();
    await expect(signer.sign()).rejects.toMatchObject({
      code: ErrorCode.TERTIARY_ISSUER_UNCONFIGURED,
    });
    await expect(signer.issuerRef()).rejects.toMatchObject({
      code: ErrorCode.TERTIARY_ISSUER_UNCONFIGURED,
    });
    await expect(signer.assess()).resolves.toBe('unknown');
  });

  it('unwraps committed capture writes and refuses conflicts', () => {
    expect(unwrapWrite({ status: 'committed', row: 7 })).toBe(7);
    expect(() => unwrapWrite({ status: 'version_conflict' })).toThrow(
      expect.objectContaining({
        code: ErrorCode.TERTIARY_ATTENDANCE_VERSION_CONFLICT,
      }),
    );
    try {
      unwrapWrite({ status: 'intent_conflict' });
      throw new Error('no throw');
    } catch (e) {
      expect((e as { getStatus(): number }).getStatus()).toBe(409);
      expect(
        (e as { getResponse(): { code: string } }).getResponse().code,
      ).toBe('IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST');
    }
  });
});
