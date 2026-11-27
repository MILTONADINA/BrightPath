import { describe, expect, it } from 'vitest';
import type { Assignment, CourseData, GenerationConfig, TeacherData, TimeSlot } from './types';
import {
  buildTimeSlots,
  calculatePriority,
  findAvailableRoom,
  findAvailableTeacher,
  formatTime,
  isSlotAvailable,
  parseTime,
  validateAssignments,
} from './generator-helpers';

const CONFIG: GenerationConfig = {
  academicYearId: 'ay-1',
  termId: 'term-1',
  schoolId: 'school-1',
  startTime: '08:00',
  endTime: '10:00',
  periodDuration: 60,
  daysOfWeek: [1, 2],
  subjectHoursPerWeek: {},
};

const slot: TimeSlot = { day: 1, startTime: '08:00', endTime: '09:00' };

function assignment(overrides: Partial<Assignment>): Assignment {
  return {
    classSectionId: 'class-1',
    courseId: 'course-1',
    teacherId: 'teacher-1',
    room: 'R1',
    slot,
    ...overrides,
  };
}

describe('time helpers', () => {
  it('converts between HH:MM and minutes since midnight', () => {
    expect(parseTime('09:30')).toBe(570);
    expect(formatTime(570)).toBe('09:30');
    expect(formatTime(5)).toBe('00:05');
  });
});

describe('buildTimeSlots', () => {
  it('lays out consecutive periods for every configured day when there are no breaks', () => {
    expect(buildTimeSlots(CONFIG)).toEqual([
      { day: 1, startTime: '08:00', endTime: '09:00' },
      { day: 1, startTime: '09:00', endTime: '10:00' },
      { day: 2, startTime: '08:00', endTime: '09:00' },
      { day: 2, startTime: '09:00', endTime: '10:00' },
    ]);
  });
});

describe('calculatePriority', () => {
  it('raises priority for lab codes and practical course names', () => {
    const base: CourseData = { id: 'c1', name: 'English', program_id: 'p1' };
    expect(calculatePriority({ ...base, code: 'PHY-LAB' })).toBe(80);
    expect(calculatePriority({ ...base, name: 'Practical English' })).toBe(70);
    expect(calculatePriority(base)).toBe(50);
  });
});

describe('isSlotAvailable and validateAssignments', () => {
  it('reports a slot taken for the same class at the same day and start time only', () => {
    const existing = [assignment({})];
    expect(isSlotAvailable(slot, 'class-1', existing)).toBe(false);
    expect(isSlotAvailable(slot, 'class-2', existing)).toBe(true);
    expect(isSlotAvailable({ ...slot, day: 2 }, 'class-1', existing)).toBe(true);
  });

  it('flags a teacher double-booked in the same period as a conflict', () => {
    const result = validateAssignments([
      assignment({ classSectionId: 'class-1' }),
      assignment({ classSectionId: 'class-2' }),
    ]);
    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0]).toContain('teacher-1');
  });
});

describe('findAvailableTeacher and findAvailableRoom', () => {
  it('picks the first teacher not already teaching that period, else the first teacher', () => {
    const teachers: TeacherData[] = [{ profile_id: 't-1' }, { profile_id: 't-2' }];
    const busy = [assignment({ teacherId: 't-1' })];
    expect(findAvailableTeacher(teachers, slot, busy)).toBe('t-2');
    expect(findAvailableTeacher([], slot, [])).toBe('');
  });

  it('skips rooms in use at that period and returns null when no rooms are configured', () => {
    expect(findAvailableRoom(['R1', 'R2'], slot, [assignment({ room: 'R1' })])).toBe('R2');
    expect(findAvailableRoom([], slot, [])).toBeNull();
  });
});
