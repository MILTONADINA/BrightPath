import {
  IdentityCeremonyConfigError,
  parseIdentityCeremonyConfig,
} from './identity-ceremony.config';

const ENV = {
  BFF_INVITATION_EXPIRY_SECONDS: '300000',
  BFF_SETUP_LINK_SECONDS: '259200',
  BFF_CEREMONY_ISSUE_LIMIT: '3',
  BFF_CEREMONY_ISSUE_WINDOW_SECONDS: '3600',
  BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
  BFF_VERIFICATION_LIMIT: '5',
  BFF_VERIFICATION_WINDOW_SECONDS: '900',
};

describe('AUTH-CEREMONY-LIFETIMES shared identity bounds', () => {
  it.each([
    ['BFF_SETUP_LINK_SECONDS', '259201'],
    ['BFF_CEREMONY_CLAIM_ATTEMPTS', '4'],
    ['BFF_VERIFICATION_LIMIT', '6'],
    ['BFF_VERIFICATION_WINDOW_SECONDS', '899'],
  ])('refuses %s outside its bound without echoing the value', (name, raw) => {
    let caught: unknown;
    try {
      parseIdentityCeremonyConfig({ ...ENV, [name]: raw });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(IdentityCeremonyConfigError);
    expect((caught as Error).message).toBe(
      `Ceremony configuration ${name} is invalid`,
    );
    expect((caught as Error).message).not.toContain(raw);
  });

  it('accepts the database and owner ceilings themselves', () => {
    expect(parseIdentityCeremonyConfig(ENV)).toMatchObject({
      setupLinkSeconds: 259200,
      ceremonyClaimAttempts: 3,
      verificationLimit: 5,
      verificationWindowSeconds: 900,
    });
  });
});
