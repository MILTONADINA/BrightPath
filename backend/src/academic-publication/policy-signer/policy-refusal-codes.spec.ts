/**
 * PPS-2/PPS-3 (BP-ASSESSMENT-POLICY-001) and BP-ERROR-CONTRACT-001: both second
 * signer refusals are registered error codes, with their status and envelope.
 */
import { ERROR_STATUS_MAP, ErrorCode } from '../../common/errors/error-codes';
import { DomainException } from '../../common/errors/domain.exception';
import { isProvenNoEffect } from '../../common/errors/proven-no-effect-conflict.exception';
import { filterException } from '../../common/filters/error-envelope.fixture';
import { assertSecondPerson } from './policy-signer.helper';

function refusalOf(draftedBy: string | null, signerId: string): unknown {
  try {
    assertSecondPerson({ drafted_by: draftedBy }, signerId);
  } catch (error) {
    return error;
  }
  throw new Error('the signature was not refused');
}

describe.each([
  ['ACADEMIC.POLICY.SELF_SIGN_FORBIDDEN', 403, 'person-a'],
  ['ACADEMIC.POLICY.DRAFTER_UNRECORDED', 409, null],
])('PPS-2/PPS-3 refusal %s', (code, status, draftedBy) => {
  it('is a registered error code with its status', () => {
    expect(Object.values(ErrorCode)).toContain(code);
    expect(
      Object.entries(ERROR_STATUS_MAP).find(([key]) => key === code)?.[1],
    ).toBe(status);
  });

  it('is thrown as a proven-no-effect domain refusal with a registered envelope', () => {
    const refusal = refusalOf(draftedBy, 'person-a');
    expect(refusal).toBeInstanceOf(DomainException);
    expect(isProvenNoEffect(refusal)).toBe(true);
    const emitted = filterException(refusal);
    expect(emitted.status).toBe(status);
    expect(emitted.body.error.code).toBe(code);
    expect(emitted.body.error.message_key).toBe(`error.${code.toLowerCase()}`);
  });
});
