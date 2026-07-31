import { deriveInvitationUsername } from './invitation-username';

describe('deriveInvitationUsername', () => {
  it('prefers an explicitly provided username', () => {
    expect(
      deriveInvitationUsername('john.doe', 'Jane Smith', 'jane@school.edu'),
    ).toBe('john.doe');
  });

  it('falls back to a slug of the display name', () => {
    expect(
      deriveInvitationUsername(undefined, 'Jane Smith', 'jane@school.edu'),
    ).toBe('jane.smith');
  });

  it('falls back to the email local part when no username/display name', () => {
    expect(
      deriveInvitationUsername(undefined, undefined, 'jane.q@school.edu'),
    ).toBe('jane.q');
  });

  it('returns null when nothing usable is provided', () => {
    expect(
      deriveInvitationUsername(undefined, undefined, undefined),
    ).toBeNull();
  });

  it('returns null when inputs slug down to empty', () => {
    expect(deriveInvitationUsername('   ', '...', undefined)).toBeNull();
  });

  it('trims leading/trailing dots produced by sanitising', () => {
    expect(deriveInvitationUsername(undefined, '  John  ', undefined)).toBe(
      'john',
    );
  });

  it('bounds a display-derived username to the database width', () => {
    expect(
      deriveInvitationUsername(undefined, 'A'.repeat(150), undefined),
    ).toHaveLength(100);
  });
});
