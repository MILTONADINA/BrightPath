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

describe('INV-SEC-275 portal session on a native MFA route', () => {
  it.each(['replace', 'remove'] as const)(
    'reads the channel refusal on %s as not available, never as a generic retryable failure',
    (action) => {
      const mapped = mapMfaError(action, 'AUTH.CREDENTIAL.CHANNEL_NOT_ADMITTED');
      expect(mapped.kind).toBe('disabled');
      expect(mapped.message).toBe(MFA_MESSAGES.errors.disabled);
      expect(mapped.keepIntent).toBe(false);
    }
  );
});
