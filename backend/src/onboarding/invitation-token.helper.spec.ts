import {
  INVITATION_EXPIRY_HOURS,
  INVITATION_EXPIRY_MS,
  hashInvitationToken,
  issueInvitationToken,
} from './invitation-token.helper';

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

  it('stores a SHA-256 digest, never the raw token', () => {
    const token = 'a'.repeat(64);
    const digest = hashInvitationToken(token);
    expect(digest).toMatch(/^[0-9a-f]{64}$/);
    expect(digest).not.toContain(token);
    expect(hashInvitationToken(token)).toBe(digest);
    expect(hashInvitationToken(`${token}x`)).not.toBe(digest);
  });
});
