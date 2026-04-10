import { describe, it, expect } from 'vitest';
import {
  attendanceSessionSchema,
  attendanceRecordSchema,
  bulkAttendanceSchema,
} from '@/lib/validations/attendance';

const VALID_UUID = '550e8400-e29b-41d4-a716-446655440000';
const PAST_DATE = new Date('2024-01-15');

describe('attendanceSessionSchema', () => {
  const validSession = {
    class_id: VALID_UUID,
    date: PAST_DATE,
    session_type: 'morning' as const,
  };

  it('accepts a valid session', () => {
    expect(() => attendanceSessionSchema.parse(validSession)).not.toThrow();
  });

  it('accepts optional course_id', () => {
    expect(() =>
      attendanceSessionSchema.parse({ ...validSession, course_id: VALID_UUID })
    ).not.toThrow();
  });

  it('rejects invalid class_id UUID', () => {
    expect(() =>
      attendanceSessionSchema.parse({ ...validSession, class_id: 'not-a-uuid' })
    ).toThrow();
  });

  it('rejects future date', () => {
    const future = new Date(Date.now() + 86400000);
    expect(() =>
      attendanceSessionSchema.parse({ ...validSession, date: future })
    ).toThrow();
  });

  it('rejects invalid session_type', () => {
    expect(() =>
      attendanceSessionSchema.parse({ ...validSession, session_type: 'break' })
    ).toThrow();
  });

  it('accepts all valid session_type values', () => {
    const types = ['morning', 'afternoon', 'lesson', 'exam'] as const;
    types.forEach((type) => {
      expect(() =>
        attendanceSessionSchema.parse({ ...validSession, session_type: type })
      ).not.toThrow();
    });
  });
});

describe('attendanceRecordSchema', () => {
  const validRecord = {
    session_id: VALID_UUID,
    student_id: VALID_UUID,
    status: 'present' as const,
  };

  it('accepts a valid record', () => {
    expect(() => attendanceRecordSchema.parse(validRecord)).not.toThrow();
  });

  it('accepts optional notes', () => {
    expect(() =>
      attendanceRecordSchema.parse({ ...validRecord, notes: 'Arrived 5 min late' })
    ).not.toThrow();
  });

  it('accepts empty string for notes', () => {
    expect(() =>
      attendanceRecordSchema.parse({ ...validRecord, notes: '' })
    ).not.toThrow();
  });

  it('rejects notes over 500 characters', () => {
    expect(() =>
      attendanceRecordSchema.parse({ ...validRecord, notes: 'a'.repeat(501) })
    ).toThrow();
  });

  it('rejects invalid status', () => {
    expect(() =>
      attendanceRecordSchema.parse({ ...validRecord, status: 'tardy' })
    ).toThrow();
  });

  it('accepts all valid status values', () => {
    const statuses = ['present', 'absent', 'late', 'excused'] as const;
    statuses.forEach((status) => {
      expect(() =>
        attendanceRecordSchema.parse({ ...validRecord, status })
      ).not.toThrow();
    });
  });

  it('rejects invalid session_id', () => {
    expect(() =>
      attendanceRecordSchema.parse({ ...validRecord, session_id: 'bad' })
    ).toThrow();
  });
});

describe('bulkAttendanceSchema', () => {
  const validBulk = {
    session_id: VALID_UUID,
    records: [
      { student_id: VALID_UUID, status: 'present' as const },
      { student_id: VALID_UUID, status: 'absent' as const },
    ],
  };

  it('accepts valid bulk data', () => {
    expect(() => bulkAttendanceSchema.parse(validBulk)).not.toThrow();
  });

  it('rejects empty records array', () => {
    expect(() =>
      bulkAttendanceSchema.parse({ ...validBulk, records: [] })
    ).toThrow();
  });

  it('rejects records array over 500 entries', () => {
    const records = Array.from({ length: 501 }, () => ({
      student_id: VALID_UUID,
      status: 'present' as const,
    }));
    expect(() =>
      bulkAttendanceSchema.parse({ ...validBulk, records })
    ).toThrow();
  });

  it('accepts records with optional notes', () => {
    const records = [{ student_id: VALID_UUID, status: 'late' as const, notes: 'Stuck in traffic' }];
    expect(() => bulkAttendanceSchema.parse({ ...validBulk, records })).not.toThrow();
  });

  it('rejects records with invalid student_id', () => {
    const records = [{ student_id: 'bad-id', status: 'present' as const }];
    expect(() => bulkAttendanceSchema.parse({ ...validBulk, records })).toThrow();
  });
});
