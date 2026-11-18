import { ErrorCode } from '../common/errors/error-codes';
import { attendanceActivation } from './tertiary-attendance-activation.helper';

describe('FR-001 course attendance activates separately', () => {
  it('denies capture and publication when attendance is disabled, even with every secondary flag on', () => {
    const r = attendanceActivation({
      courseAttendance: false,
      biometric: true,
      examEligibilityBar: true,
      warnings: true,
      guardianDisclosure: true,
    });
    expect(r.attendanceOperations).toBe(false);
    expect(r.denial).toBe(ErrorCode.TERTIARY_ATTENDANCE_DISABLED);
    expect(Object.values(r.exposed)).toEqual([false, false, false, false]);
  });

  it('commits only the attendance operation when attendance alone is enabled', () => {
    const r = attendanceActivation({ courseAttendance: true });
    expect(r.attendanceOperations).toBe(true);
    expect(r.denial).toBeNull();
    expect(Object.values(r.exposed)).toEqual([false, false, false, false]);
  });

  it('exposes a secondary effect only through its own flag', () => {
    const r = attendanceActivation({ courseAttendance: true, warnings: true });
    expect(r.exposed).toEqual({
      biometric: false,
      examEligibilityBar: false,
      warnings: true,
      guardianDisclosure: false,
    });
  });

  it('fails closed for missing or non-boolean flags', () => {
    expect(attendanceActivation(null).attendanceOperations).toBe(false);
    expect(attendanceActivation(undefined).attendanceOperations).toBe(false);
    expect(
      attendanceActivation({ courseAttendance: 'true' as unknown as boolean })
        .attendanceOperations,
    ).toBe(false);
  });
});
