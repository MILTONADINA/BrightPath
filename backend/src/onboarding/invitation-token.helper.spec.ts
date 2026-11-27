import { createHash, createHmac } from 'crypto';
import {
  INVITATION_EXPIRY_HOURS,
  INVITATION_EXPIRY_MS,
  hashInvitationToken,
  issueInvitationToken,
} from './invitation-token.helper';
import {
  purposeDigest,
  resetPurposeKeysForTest,
} from '../common/purpose-keys.helper';

describe('invitation token helper (OWNER-INVITE-001)', () => {
  it('fixes the invitation expiry at 72 hours', () => {
    expect(INVITATION_EXPIRY_HOURS).toBe(72);
    expect(INVITATION_EXPIRY_MS).toBe(72 * 60 * 60 * 1000);
  });

  it('issues a 244-bit hex token that differs on every call', () => {
    const a = issueInvitationToken();
    const b = issueInvitationToken();
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toBe(b);
  });

  it('stores a keyed digest, never the raw token', () => {
    process.env.ENCRYPTION_KEY = 'invitation-token-test-encryption-key';
    const token = 'a'.repeat(64);
    const digest = hashInvitationToken(token);
    expect(digest).toMatch(/^[0-9a-f]{64}$/);
    expect(digest).not.toContain(token);
    expect(hashInvitationToken(token)).toBe(digest);
    expect(hashInvitationToken(`${token}x`)).not.toBe(digest);
  });

  it('keys the digest with the INVITATION_TOKEN purpose key, not the raw ENCRYPTION_KEY (FR-005)', () => {
    const previous = process.env.ENCRYPTION_KEY;
    process.env.ENCRYPTION_KEY = 'invitation-token-test-encryption-key';
    resetPurposeKeysForTest();
    try {
      const token = 'a'.repeat(64);
      const rawRoot = createHmac('sha256', process.env.ENCRYPTION_KEY)
        .update('invitation-token:v1')
        .update('\0')
        .update(token)
        .digest('hex');
      const unkeyed = createHash('sha256').update(token).digest('hex');
      expect(hashInvitationToken(token)).toBe(
        purposeDigest('INVITATION_TOKEN', ['invitation-token:v1', token]),
      );
      expect(hashInvitationToken(token)).not.toBe(rawRoot);
      expect(hashInvitationToken(token)).not.toBe(unkeyed);
    } finally {
      process.env.ENCRYPTION_KEY = previous;
      resetPurposeKeysForTest();
    }
  });

  it('fails closed when ENCRYPTION_KEY is unavailable', () => {
    const previous = process.env.ENCRYPTION_KEY;
    delete process.env.ENCRYPTION_KEY;
    try {
      expect(() => hashInvitationToken('a'.repeat(64))).toThrow(
        'Invitation token key is unavailable',
      );
    } finally {
      process.env.ENCRYPTION_KEY = previous;
    }
  });
});
