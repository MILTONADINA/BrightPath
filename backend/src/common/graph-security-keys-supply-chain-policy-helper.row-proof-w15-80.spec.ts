import {
  claimAuthority,
  CLIENT_CLAIM_KINDS,
  DEFAULT_PIN_POLICY,
  isAcceptablePinEvidence,
  transportOutcome,
} from './graph-security-keys-supply-chain-policy-helper';

/** Backend policy proofs only: these do not execute Flutter or target artifacts. */
describe('feature 80 backend transport policy (native artifact evidence remains required)', () => {
  it('BP-NATIVE-TRANSPORT-TRUST-001 FR-015 NOT_PROVEN (native-only row; backend model has no production consumer): invalid platform observations are unavailable, never trusted', () => {
    for (const chain_valid of [false, true]) {
      for (const hostname_valid of [false, true]) {
        for (const callback_accepts_invalid_chain of [false, true]) {
          expect(
            transportOutcome({
              chain_valid,
              hostname_valid,
              callback_accepts_invalid_chain,
            }),
          ).toBe(chain_valid && hostname_valid ? 'TRUSTED' : 'UNAVAILABLE');
        }
      }
    }
    expect(claimAuthority('TLS_FAILURE', 'cached success')).toEqual({
      grants_authority: false,
      grants_telemetry_permission: false,
      grants_availability: false,
    });
  });

  it('BP-NATIVE-TRANSPORT-TRUST-001 FR-016 NOT_PROVEN (native-only row; accepted mobile-security ADR absent): the backend policy keeps additional pinning disabled pending O-80-4', () => {
    expect(DEFAULT_PIN_POLICY).toBe('DISABLED');
    for (const chain_valid of [false, true]) {
      expect(
        isAcceptablePinEvidence({
          chain_valid,
          hostname_valid: true,
          callback_accepts_invalid_chain: true,
        }),
      ).toBe(false);
    }
  });

  it('BP-NATIVE-TRANSPORT-TRUST-001 FR-017 NOT_PROVEN (native-only row; no Flutter callback or ship gate exercised): callback acceptance cannot rescue an invalid chain or hostname', () => {
    for (const observation of [
      { chain_valid: false, hostname_valid: true },
      { chain_valid: true, hostname_valid: false },
      { chain_valid: false, hostname_valid: false },
    ]) {
      for (const callback_accepts_invalid_chain of [false, true]) {
        const input = { ...observation, callback_accepts_invalid_chain };
        expect(transportOutcome(input)).toBe('UNAVAILABLE');
        expect(isAcceptablePinEvidence(input)).toBe(false);
      }
    }
  });

  it('BP-NATIVE-TRANSPORT-TRUST-001 FR-018 NOT_PROVEN (needs Android and iOS target-artifact tests): backend claim decisions grant nothing for native matrix branch reports', () => {
    // Reports are untrusted values, not evidence that a device branch ran.
    const branches = [
      'valid',
      'invalid_hostname',
      'invalid_chain',
      'expired',
      'rotated',
      'compromised',
      'first_install_offline',
      'store_outage',
      'biometric_unavailable',
      'biometric_fail',
      'biometric_cancel',
      'biometric_lockout',
      'factor_change',
      'root_false_positive',
      'root_false_negative',
      'jailbreak_false_positive',
      'jailbreak_false_negative',
      'wrong_signing',
      'wrong_channel',
      'wrong_store_link',
      'update_rollback',
      'old_client_return',
      'local_unsynced_data',
      'emergency_recovery',
    ];
    expect(Array.from(CLIENT_CLAIM_KINDS).length).toBeGreaterThan(0);
    for (const kind of CLIENT_CLAIM_KINDS) {
      for (const branch of branches) {
        expect(claimAuthority(kind, { branch, success: true })).toEqual({
          grants_authority: false,
          grants_telemetry_permission: false,
          grants_availability: false,
        });
      }
    }
  });
});
