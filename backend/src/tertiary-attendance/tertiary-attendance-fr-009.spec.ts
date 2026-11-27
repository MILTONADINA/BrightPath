import { evaluateBiometricMatch } from './tertiary-attendance-biometric.helper';

const base = {
  matched: true,
  enrolmentActive: true,
  sessionActive: true,
  scopeCurrent: true,
};

describe('FR-009 biometric match is evidence, never a commit', () => {
  it('a valid match retains evidence but commits nothing', () => {
    expect(evaluateBiometricMatch(base)).toEqual({
      commitsAttendance: false,
      retainEvidence: true,
      reject: false,
      reason: null,
    });
  });

  it.each([
    ['enrolmentActive', 'enrolment_revoked'],
    ['sessionActive', 'session_inactive'],
    ['scopeCurrent', 'scope_revoked'],
  ])('rejects a match when %s is false', (key, reason) => {
    const r = evaluateBiometricMatch({ ...base, [key]: false });
    expect(r.commitsAttendance).toBe(false);
    expect(r.reject).toBe(true);
    expect(r.reason).toBe(reason);
  });

  it('rejects any payload carrying a raw template and retains no evidence', () => {
    const r = evaluateBiometricMatch({
      ...base,
      payload: { rawTemplate: 'x' },
    });
    expect(r).toMatchObject({
      reject: true,
      retainEvidence: false,
      reason: 'raw_template_in_payload',
    });
  });
});
