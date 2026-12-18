import { describe, it, expect } from 'vitest';
import {
  ATTENDANCE_STATUSES,
  ATTENDANCE_STATUS_VALUES,
} from '@/lib/constants/attendance';
import type { AttendanceStatus } from '@/lib/constants/attendance';
import { isAttendanceStatus } from '@/lib/constants/attendance';

describe('ATTENDANCE_STATUSES', () => {
  it('contains exactly five statuses', () => {
    expect(ATTENDANCE_STATUSES).toHaveLength(5);
  });

  it('contains present, absent, late, excused, and half_day', () => {
    const values = ATTENDANCE_STATUSES.map((s) => s.value);
    expect(values).toContain('present');
    expect(values).toContain('absent');
    expect(values).toContain('late');
    expect(values).toContain('excused');
    expect(values).toContain('half_day');
  });

  it('every status has a non-empty label', () => {
    expect(ATTENDANCE_STATUSES.length).toBeGreaterThan(0);
    for (const status of ATTENDANCE_STATUSES) {
      expect(status.label.trim().length).toBeGreaterThan(0);
    }
  });

  it('every status has a non-empty color class string', () => {
    expect(ATTENDANCE_STATUSES.length).toBeGreaterThan(0);
    for (const status of ATTENDANCE_STATUSES) {
      expect(status.color.trim().length).toBeGreaterThan(0);
    }
  });

  it('every status uses a distinct text-* bg-* hue pair of one family', () => {
    const hues = ATTENDANCE_STATUSES.map((status) => {
      const m = /^text-([a-z]+)-\d+ bg-([a-z]+)-\d+$/.exec(status.color);
      expect(m).not.toBeNull();
      expect(m![1]).toBe(m![2]);
      return m![1];
    });
    expect(new Set(hues).size).toBe(hues.length);
  });

  it('half_day status has a yellow color class', () => {
    const half = ATTENDANCE_STATUSES.find((s) => s.value === 'half_day');
    expect(half?.color).toContain('yellow');
  });

  it('present status has a green color class', () => {
    const present = ATTENDANCE_STATUSES.find((s) => s.value === 'present');
    expect(present?.color).toContain('green');
  });

  it('absent status has a red color class', () => {
    const absent = ATTENDANCE_STATUSES.find((s) => s.value === 'absent');
    expect(absent?.color).toContain('red');
  });

  it('late status has an orange color class', () => {
    const late = ATTENDANCE_STATUSES.find((s) => s.value === 'late');
    expect(late?.color).toContain('orange');
  });

  it('excused status has a blue color class', () => {
    const excused = ATTENDANCE_STATUSES.find((s) => s.value === 'excused');
    expect(excused?.color).toContain('blue');
  });

  it('all status values are unique', () => {
    const values = ATTENDANCE_STATUSES.map((s) => s.value);
    const unique = new Set(values);
    expect(unique.size).toBe(values.length);
  });
});

describe('ATTENDANCE_STATUS_VALUES', () => {
  it('PRESENT equals "present"', () => {
    expect(ATTENDANCE_STATUS_VALUES.PRESENT).toBe('present');
  });

  it('ABSENT equals "absent"', () => {
    expect(ATTENDANCE_STATUS_VALUES.ABSENT).toBe('absent');
  });

  it('LATE equals "late"', () => {
    expect(ATTENDANCE_STATUS_VALUES.LATE).toBe('late');
  });

  it('EXCUSED equals "excused"', () => {
    expect(ATTENDANCE_STATUS_VALUES.EXCUSED).toBe('excused');
  });

  it('HALF_DAY equals "half_day"', () => {
    expect(ATTENDANCE_STATUS_VALUES.HALF_DAY).toBe('half_day');
  });

  it('values are consistent with ATTENDANCE_STATUSES array', () => {
    const arrayValues = ATTENDANCE_STATUSES.map((s) => s.value);
    const enumValues = Object.values(ATTENDANCE_STATUS_VALUES);

    expect(enumValues.length).toBeGreaterThan(0);
    for (const v of enumValues) {
      expect(arrayValues).toContain(v);
    }
  });
});

describe('AttendanceStatus type', () => {
  it('valid status values compile without error', () => {
    const all: AttendanceStatus[] = [
      'present',
      'absent',
      'late',
      'excused',
      'half_day',
    ];
    expect(all.map((v) => isAttendanceStatus(v))).toEqual(all.map(() => true));
    expect([...all].sort()).toEqual(
      ATTENDANCE_STATUSES.map((s) => s.value).sort(),
    );
  });
});

describe('isAttendanceStatus', () => {
  it('accepts every declared status and rejects others', () => {
    for (const v of Object.values(ATTENDANCE_STATUS_VALUES)) {
      expect(isAttendanceStatus(v)).toBe(true);
    }
    expect(isAttendanceStatus('none')).toBe(false);
    expect(isAttendanceStatus('')).toBe(false);
  });
});
