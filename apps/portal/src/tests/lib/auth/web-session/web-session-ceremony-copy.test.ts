/**
 * INV-SEC-030: the words the person sees for each ceremony outcome are fixed.
 * A refused link reads the same whatever made it unusable, and no copy names a
 * token, a provider or the reason a link failed.
 */
import { describe, expect, it } from 'vitest';
import type { CeremonyFailureKind } from '@/lib/auth/web-session/ceremonies';
import {
  ceremonyFailureCopy,
  CeremonyFailureError,
  type CeremonyContext,
} from '@/lib/auth/web-session/ceremony-copy';

const KINDS: CeremonyFailureKind[] = [
  'link-invalid',
  'password-rejected',
  'password-policy',
  'indeterminate',
  'current-password-invalid',
  'locked',
  'account-exists',
  'invitation-unavailable',
  'invalid-input',
  'unauthenticated',
  'refused',
  'throttled',
  'unsupported',
  'unavailable',
];
const CONTEXTS: CeremonyContext[] = ['recovery', 'setup', 'invitation', 'change', 'reauth', 'request'];

describe('ceremonyFailureCopy', () => {
  it.each(KINDS)('has bounded, provider-free copy for %s in every context', (kind) => {
    for (const context of CONTEXTS) {
      const copy = ceremonyFailureCopy({ kind }, context);
      expect(copy.length, `${kind}/${context}`).toBeGreaterThan(15);
      expect(copy.length, `${kind}/${context}`).toBeLessThan(260);
      expect(copy, `${kind}/${context}`).not.toMatch(/token|supabase|gotrue|jwt|provider|stack|exception/i);
    }
  });

  it('reads the same for a link however it failed', () => {
    for (const context of CONTEXTS) {
      const bare = ceremonyFailureCopy({ kind: 'link-invalid' }, context);
      expect(ceremonyFailureCopy({ kind: 'link-invalid', message: 'consumed yesterday', hints: ['x'] }, context)).toBe(bare);
    }
  });

  it('uses the server wording only for an unavailable invitation', () => {
    expect(ceremonyFailureCopy({ kind: 'invitation-unavailable', message: 'Ask an administrator.' }, 'invitation')).toBe(
      'Ask an administrator.',
    );
    expect(ceremonyFailureCopy({ kind: 'invitation-unavailable' }, 'invitation')).toMatch(/cannot be accepted online/);
    expect(ceremonyFailureCopy({ kind: 'unavailable', message: 'server words' }, 'recovery')).not.toContain('server words');
  });

  it('keeps the password rules out of the sentence (they are listed separately)', () => {
    expect(ceremonyFailureCopy({ kind: 'password-policy', hints: ['rule one'] }, 'change')).not.toContain('rule one');
  });

  it('explains what to do after an unconfirmed password change', () => {
    expect(ceremonyFailureCopy({ kind: 'indeterminate' }, 'recovery')).toMatch(/request a new link/i);
  });
});

describe('CeremonyFailureError', () => {
  it('carries the failure and exactly the fixed copy', () => {
    const failure = { kind: 'locked', message: 'ignored' } as const;
    const error = new CeremonyFailureError(failure, 'reauth');
    expect(error).toBeInstanceOf(Error);
    expect(error.failure).toBe(failure);
    expect(error.message).toBe(ceremonyFailureCopy(failure, 'reauth'));
  });
});
