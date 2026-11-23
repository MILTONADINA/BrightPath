import { describe, expect, it } from 'vitest';
import { mapMfaError } from './mfa-error-map';
import { MFA_MESSAGES } from './mfa-messages';

describe('sign-in MFA challenge error mapping', () => {
  it('shows the code-rejected message for the BFF wrong-code refusal (AUTH.MFA.VERIFICATION_FAILED)', () => {
    const mapped = mapMfaError('challenge', 'AUTH.MFA.VERIFICATION_FAILED');
    expect(mapped.kind).toBe('code-rejected');
    expect(mapped.message).toBe(MFA_MESSAGES.errors['code-rejected']);
    expect(mapped.keepIntent).toBe(false);
  });

  it('keeps the legacy AUTH.CEREMONY.REFUSED mapping for a challenge', () => {
    expect(mapMfaError('challenge', 'AUTH.CEREMONY.REFUSED').kind).toBe('code-rejected');
  });

  it('stays generic outside the challenge action', () => {
    expect(mapMfaError('enroll', 'AUTH.MFA.VERIFICATION_FAILED').kind).toBe('generic');
  });
});
