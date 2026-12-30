import { ErrorCode } from '../common/errors/error-codes';
import {
  CAPTURE_METHOD_OPERATIONS,
  CAPTURE_METHODS,
  captureMethodGate,
} from './tertiary-attendance-method-gate.helper';

const on = { courseAttendance: true };

describe('FR-010 / US-85.8 per-method gates', () => {
  it('maps each method to its own distinct operation', () => {
    const ops = CAPTURE_METHODS.map((m) => CAPTURE_METHOD_OPERATIONS[m]);
    expect(new Set(ops).size).toBe(CAPTURE_METHODS.length);
  });

  it('manual capture works with every other method unapproved', () => {
    expect(captureMethodGate('manual', {}, on).allowed).toBe(true);
  });

  it('approving QR only leaves NFC and biometric denied', () => {
    const approvals = { qr: true };
    expect(captureMethodGate('qr', approvals, on).allowed).toBe(true);
    const nfc = captureMethodGate('nfc', approvals, on);
    const bio = captureMethodGate('biometric', approvals, on);
    expect(nfc).toEqual({
      allowed: false,
      code: ErrorCode.TERTIARY_ATTENDANCE_METHOD_NOT_APPROVED,
      missing: 'nfc.approval',
    });
    expect(bio.missing).toBe('biometric.approval');
  });

  it('denies every method when course attendance is off', () => {
    expect(Array.from(CAPTURE_METHODS).length).toBeGreaterThan(0);
    for (const m of CAPTURE_METHODS) {
      const v = captureMethodGate(
        m,
        { qr: true, nfc: true, biometric: true },
        {},
      );
      expect(v.allowed).toBe(false);
      expect(v.code).toBe(ErrorCode.TERTIARY_ATTENDANCE_DISABLED);
    }
  });

  it('treats unknown methods and non-true approvals as denied', () => {
    expect(captureMethodGate('face', { qr: true }, on).allowed).toBe(false);
    expect(
      captureMethodGate('qr', { qr: 'yes' as unknown as boolean }, on).allowed,
    ).toBe(false);
    expect(captureMethodGate('qr', null, on).allowed).toBe(false);
  });
});
