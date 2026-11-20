import {
  BIOMETRIC_PREREQUISITE_KINDS,
  biometricActivationAllowed,
  biometricMatchOutcome,
  captureMethodGate,
} from './graph-tertiary-attendance-capture-policy-helper';

describe('BPB-TERTIARY-ATTENDANCE-CAPTURE policy', () => {
  describe('BP-BLUEPRINT-0525-AC-001 Biometric activation is denied unless every prerequisite is approved and a match alone commits nothing', () => {
    it('lists the nine spec prerequisites and allows only the full set', () => {
      expect(BIOMETRIC_PREREQUISITE_KINDS).toHaveLength(9);
      expect(biometricActivationAllowed(BIOMETRIC_PREREQUISITE_KINDS)).toEqual({
        allowed: true,
        missing: [],
      });
    });

    it.each(BIOMETRIC_PREREQUISITE_KINDS)(
      'denies when %s is removed',
      (kind) => {
        const rest = BIOMETRIC_PREREQUISITE_KINDS.filter((k) => k !== kind);
        expect(biometricActivationAllowed(rest)).toEqual({
          allowed: false,
          missing: [kind],
        });
        const gate = captureMethodGate('BIOMETRIC', {
          methods: ['BIOMETRIC'],
          biometricPrerequisites: rest,
        });
        expect(gate).toEqual({ allowed: false, missing: [kind] });
      },
    );

    it('never commits attendance from a match, even with valid scope', () => {
      expect(
        biometricMatchOutcome({
          enrolmentActive: true,
          sessionActive: true,
          scopeValid: true,
        }),
      ).toEqual({ commitsAttendance: false, evidence: true });
      expect(
        biometricMatchOutcome({
          enrolmentActive: false,
          sessionActive: true,
          scopeValid: true,
        }),
      ).toEqual({ commitsAttendance: false, evidence: false });
      expect(
        biometricMatchOutcome({
          enrolmentActive: true,
          sessionActive: false,
          scopeValid: true,
        }).evidence,
      ).toBe(false);
      expect(
        biometricMatchOutcome({
          enrolmentActive: true,
          sessionActive: true,
          scopeValid: false,
        }).evidence,
      ).toBe(false);
    });
  });

  describe('BP-BLUEPRINT-0526-AC-001 Approving QR capture only leaves biometric and NFC ingestion denied', () => {
    it('allows QR and denies biometric and NFC naming the missing decision', () => {
      const approvals = { methods: ['QR' as const] };
      expect(captureMethodGate('QR', approvals)).toEqual({
        allowed: true,
        missing: [],
      });
      expect(captureMethodGate('NFC', approvals)).toEqual({
        allowed: false,
        missing: ['NFC_operation'],
      });
      const bio = captureMethodGate('BIOMETRIC', approvals);
      expect(bio.allowed).toBe(false);
      expect(bio.missing).toContain('BIOMETRIC_operation');
      expect(bio.missing).toHaveLength(1 + BIOMETRIC_PREREQUISITE_KINDS.length);
    });
  });
});
