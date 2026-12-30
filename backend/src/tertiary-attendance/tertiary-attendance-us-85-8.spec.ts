import { ErrorCode } from '../common/errors/error-codes';
import {
  BIOMETRIC_PREREQUISITES,
  biometricActivationAllowed,
} from './tertiary-attendance-biometric.helper';

const all = Object.fromEntries(BIOMETRIC_PREREQUISITES.map((p) => [p, true]));

describe('US-85.8 biometric activation requires every prerequisite', () => {
  it('allows activation only when all prerequisites are approved', () => {
    expect(biometricActivationAllowed(all).allowed).toBe(true);
  });

  it.each(BIOMETRIC_PREREQUISITES)(
    'denies and names %s when it is removed',
    (p) => {
      const v = biometricActivationAllowed({ ...all, [p]: false });
      expect(v.allowed).toBe(false);
      expect(v.missing).toEqual([p]);
      expect(v.code).toBe(
        ErrorCode.TERTIARY_ATTENDANCE_BIOMETRIC_PREREQUISITE_MISSING,
      );
    },
  );

  it('denies with nothing approved or with null input', () => {
    expect(biometricActivationAllowed(null).missing).toHaveLength(
      BIOMETRIC_PREREQUISITES.length,
    );
    expect(biometricActivationAllowed({}).allowed).toBe(false);
  });
});
