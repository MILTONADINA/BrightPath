import { featurePhonePresence } from './graph-tertiary-attendance-decisions-policy-helper';

const ok = {
  providerAuthenticated: true,
  providerAccountBound: true,
  costAuthorityCurrent: true,
  identityBound: true,
  simSwapDetected: false,
  replayKeySeen: false,
  disclosureCurrent: true,
};

describe('feature-phone presence coverage gaps', () => {
  it('admits a fully bound check-in as evidence that still creates no presence', () => {
    expect(featurePhonePresence(ok)).toEqual({
      admitted: true,
      createsPresence: false,
    });
  });

  it.each([
    ['providerAuthenticated', false, 'provider_unauthenticated'],
    ['providerAccountBound', false, 'provider_account_unbound'],
    ['costAuthorityCurrent', false, 'cost_authority_missing'],
    ['identityBound', false, 'identity_unbound'],
    ['simSwapDetected', true, 'sim_swap'],
    ['replayKeySeen', true, 'replay'],
    ['disclosureCurrent', false, 'disclosure_revoked'],
  ])('denies when %s is %s', (field, value, denial) => {
    expect(featurePhonePresence({ ...ok, [field]: value } as never)).toEqual({
      admitted: false,
      createsPresence: false,
      denial,
    });
  });
});
