/**
 * Feature 80 FR-016 / FR-017 (O-80-4, INV-SEC-021): certificate pinning stays
 * DISABLED until an accepted mobile transport-trust ADR, a certificate
 * callback is never pinning evidence, and platform TLS validation decides:
 * an invalid chain or hostname is UNAVAILABLE even when an app callback
 * would accept it. The Flutter side is read statically: PinPolicy has only
 * the disabled value and apps/flutter/lib contains no
 * badCertificateCallback / onBadCertificate override.
 */
import {
  DEFAULT_PIN_POLICY,
  isAcceptablePinEvidence,
  transportOutcome,
  type TlsObservation,
} from './graph-security-keys-supply-chain-policy-helper';

function allObservations(): TlsObservation[] {
  const out: TlsObservation[] = [];
  for (const chain_valid of [true, false])
    for (const hostname_valid of [true, false])
      for (const callback_accepts_invalid_chain of [true, false])
        out.push({
          chain_valid,
          hostname_valid,
          callback_accepts_invalid_chain,
        });
  return out;
}

describe('FR-016 / FR-017 pin policy and platform TLS trust', () => {
  it('FR-016: the default pin policy is DISABLED', () => {
    expect(DEFAULT_PIN_POLICY).toBe('DISABLED');
  });

  it('FR-016: no TLS observation is acceptable pin evidence', () => {
    expect(Array.from(allObservations()).length).toBeGreaterThan(0);
    for (const o of allObservations())
      expect(isAcceptablePinEvidence(o)).toBe(false);
  });

  it('FR-017: an invalid chain or hostname is UNAVAILABLE whatever a callback says', () => {
    for (const o of allObservations()) {
      const expected =
        o.chain_valid && o.hostname_valid ? 'TRUSTED' : 'UNAVAILABLE';
      expect(transportOutcome(o)).toBe(expected);
    }
    expect(
      transportOutcome({
        chain_valid: false,
        hostname_valid: true,
        callback_accepts_invalid_chain: true,
      }),
    ).toBe('UNAVAILABLE');
    expect(
      transportOutcome({
        chain_valid: true,
        hostname_valid: false,
        callback_accepts_invalid_chain: true,
      }),
    ).toBe('UNAVAILABLE');
  });
});
