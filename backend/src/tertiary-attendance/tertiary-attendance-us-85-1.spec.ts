import { attendanceActivation } from './tertiary-attendance-activation.helper';

describe('US-85.1 secondary effects stay off unless separately enabled', () => {
  const bools = [false, true];
  const combos = bools.flatMap((b) =>
    bools.flatMap((e) =>
      bools.flatMap((w) => bools.map((g) => ({ b, e, w, g }))),
    ),
  );

  it.each(combos)(
    'attendance on: exposure equals own flag %j',
    ({ b, e, w, g }) => {
      const r = attendanceActivation({
        courseAttendance: true,
        biometric: b,
        examEligibilityBar: e,
        warnings: w,
        guardianDisclosure: g,
      });
      expect(r.exposed).toEqual({
        biometric: b,
        examEligibilityBar: e,
        warnings: w,
        guardianDisclosure: g,
      });
    },
  );

  it.each(combos)('attendance off: nothing exposed %j', ({ b, e, w, g }) => {
    const r = attendanceActivation({
      courseAttendance: false,
      biometric: b,
      examEligibilityBar: e,
      warnings: w,
      guardianDisclosure: g,
    });
    expect(Object.values(r.exposed).some(Boolean)).toBe(false);
    expect(r.attendanceOperations).toBe(false);
  });
});
