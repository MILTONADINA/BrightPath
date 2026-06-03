/**
 * Extended tests for timetable-generator.ts
 *
 * Covers generateDefaultSlots, validateTimetable, and generateTimetableLegacy
 * (the legacy/compatibility layer that doesn't require network calls).
 */

import { describe, it, expect } from 'vitest';

import {
  generateDefaultSlots,
  validateTimetable,
  generateTimetableLegacy,
  type ScheduledSlot,
  type LegacyTimeSlot,
  type LegacyAssignment,
} from '@/lib/timetable-generator';

describe('generateDefaultSlots', () => {
  it('generates slots for default parameters', () => {
    const slots = generateDefaultSlots();
    expect(slots.length).toBeGreaterThan(0);
    // Should cover Mon-Fri
    const days = new Set(slots.map(s => s.dayOfWeek));
    expect(days.size).toBe(5);
    expect(days.has(1)).toBe(true); // Monday
    expect(days.has(5)).toBe(true); // Friday
  });

  it('generates correct slot times for 40-min lessons with 10-min breaks', () => {
    const slots = generateDefaultSlots('08:00', '10:00', 40, 10);
    // From 08:00-10:00 with 40min lessons and 10min breaks:
    // Slot 1: 08:00-08:40 (break 08:40-08:50)
    // Slot 2: 08:50-09:30 (break 09:30-09:40)
    // Slot 3: 09:40-10:20 > 10:00, so only 2 slots per day
    // Actually: 09:40+40=10:20 > 10:00, so slot end 10:20 > 10:00 means it won't fit
    // So 2 slots per day * 5 days = 10
    const mondaySlots = slots.filter(s => s.dayOfWeek === 1);
    expect(mondaySlots).toHaveLength(2);
    expect(mondaySlots[0].startTime).toBe('08:00');
    expect(mondaySlots[0].endTime).toBe('08:40');
    expect(mondaySlots[1].startTime).toBe('08:50');
    expect(mondaySlots[1].endTime).toBe('09:30');
  });

  it('generates slots with custom parameters', () => {
    const slots = generateDefaultSlots('09:00', '12:00', 60, 15);
    const mondaySlots = slots.filter(s => s.dayOfWeek === 1);
    expect(mondaySlots[0].startTime).toBe('09:00');
    expect(mondaySlots[0].endTime).toBe('10:00');
    // Next: 10:15-11:15
    expect(mondaySlots[1].startTime).toBe('10:15');
    expect(mondaySlots[1].endTime).toBe('11:15');
  });

  it('returns slots sorted by day', () => {
    const slots = generateDefaultSlots();
    for (let i = 1; i < slots.length; i++) {
      if (slots[i].dayOfWeek === slots[i - 1].dayOfWeek) {
        expect(slots[i].startTime >= slots[i - 1].startTime).toBe(true);
      }
    }
  });
});

describe('validateTimetable', () => {
  it('returns valid for non-conflicting schedule', () => {
    const slots: ScheduledSlot[] = [
      {
        dayOfWeek: 1, startTime: '08:00', endTime: '08:40',
        assignment: { classId: 'c1', courseId: 'co1', teacherId: 't1', room: 'R101' },
      },
      {
        dayOfWeek: 1, startTime: '09:00', endTime: '09:40',
        assignment: { classId: 'c1', courseId: 'co2', teacherId: 't2', room: 'R102' },
      },
    ];
    const result = validateTimetable(slots);
    expect(result.valid).toBe(true);
    expect(result.conflicts).toHaveLength(0);
  });

  it('detects teacher conflict', () => {
    const slots: ScheduledSlot[] = [
      {
        dayOfWeek: 1, startTime: '08:00', endTime: '08:40',
        assignment: { classId: 'c1', courseId: 'co1', teacherId: 't1', room: 'R101' },
      },
      {
        dayOfWeek: 1, startTime: '08:20', endTime: '09:00',
        assignment: { classId: 'c2', courseId: 'co2', teacherId: 't1', room: 'R102' },
      },
    ];
    const result = validateTimetable(slots);
    expect(result.valid).toBe(false);
    expect(result.conflicts.some(c => c.includes('Teacher conflict'))).toBe(true);
  });

  it('detects class conflict', () => {
    const slots: ScheduledSlot[] = [
      {
        dayOfWeek: 2, startTime: '10:00', endTime: '10:40',
        assignment: { classId: 'c1', courseId: 'co1', teacherId: 't1', room: 'R101' },
      },
      {
        dayOfWeek: 2, startTime: '10:20', endTime: '11:00',
        assignment: { classId: 'c1', courseId: 'co2', teacherId: 't2', room: 'R102' },
      },
    ];
    const result = validateTimetable(slots);
    expect(result.valid).toBe(false);
    expect(result.conflicts.some(c => c.includes('Class conflict'))).toBe(true);
  });

  it('detects room conflict', () => {
    const slots: ScheduledSlot[] = [
      {
        dayOfWeek: 3, startTime: '08:00', endTime: '08:40',
        assignment: { classId: 'c1', courseId: 'co1', teacherId: 't1', room: 'LAB1' },
      },
      {
        dayOfWeek: 3, startTime: '08:20', endTime: '09:00',
        assignment: { classId: 'c2', courseId: 'co2', teacherId: 't2', room: 'LAB1' },
      },
    ];
    const result = validateTimetable(slots);
    expect(result.valid).toBe(false);
    expect(result.conflicts.some(c => c.includes('Room conflict'))).toBe(true);
  });

  it('allows same teacher on different days', () => {
    const slots: ScheduledSlot[] = [
      {
        dayOfWeek: 1, startTime: '08:00', endTime: '08:40',
        assignment: { classId: 'c1', courseId: 'co1', teacherId: 't1' },
      },
      {
        dayOfWeek: 2, startTime: '08:00', endTime: '08:40',
        assignment: { classId: 'c1', courseId: 'co1', teacherId: 't1' },
      },
    ];
    const result = validateTimetable(slots);
    expect(result.valid).toBe(true);
  });

  it('allows same room on non-overlapping times', () => {
    const slots: ScheduledSlot[] = [
      {
        dayOfWeek: 1, startTime: '08:00', endTime: '08:40',
        assignment: { classId: 'c1', courseId: 'co1', teacherId: 't1', room: 'R101' },
      },
      {
        dayOfWeek: 1, startTime: '08:40', endTime: '09:20',
        assignment: { classId: 'c2', courseId: 'co2', teacherId: 't2', room: 'R101' },
      },
    ];
    const result = validateTimetable(slots);
    expect(result.valid).toBe(true);
  });

  it('handles empty schedule', () => {
    const result = validateTimetable([]);
    expect(result.valid).toBe(true);
    expect(result.conflicts).toHaveLength(0);
  });

  it('handles single slot', () => {
    const slots: ScheduledSlot[] = [
      {
        dayOfWeek: 1, startTime: '08:00', endTime: '08:40',
        assignment: { classId: 'c1', courseId: 'co1', teacherId: 't1' },
      },
    ];
    const result = validateTimetable(slots);
    expect(result.valid).toBe(true);
  });
});

describe('generateTimetableLegacy', () => {
  it('generates a valid timetable for simple input', async () => {
    const availableSlots: LegacyTimeSlot[] = [
      { dayOfWeek: 1, startTime: '08:00', endTime: '08:40' },
      { dayOfWeek: 1, startTime: '09:00', endTime: '09:40' },
      { dayOfWeek: 2, startTime: '08:00', endTime: '08:40' },
    ];

    const assignments: LegacyAssignment[] = [
      { classId: 'c1', courseId: 'co1', teacherId: 't1' },
      { classId: 'c2', courseId: 'co2', teacherId: 't2' },
    ];

    const result = await generateTimetableLegacy({
      termId: 'term1',
      classAssignments: assignments,
      availableSlots,
    });

    expect(result).toHaveLength(2);
    // Each assignment should have a slot
    const classIds = result.map(s => s.assignment.classId);
    expect(classIds).toContain('c1');
    expect(classIds).toContain('c2');
  });

  it('throws when constraints make scheduling impossible', async () => {
    const availableSlots: LegacyTimeSlot[] = [
      { dayOfWeek: 1, startTime: '08:00', endTime: '08:40' },
    ];

    // 2 assignments but only 1 slot + same teacher = conflict
    const assignments: LegacyAssignment[] = [
      { classId: 'c1', courseId: 'co1', teacherId: 't1' },
      { classId: 'c2', courseId: 'co2', teacherId: 't1' },
    ];

    await expect(
      generateTimetableLegacy({
        termId: 'term1',
        classAssignments: assignments,
        availableSlots,
      })
    ).rejects.toThrow('Unable to generate valid timetable');
  });

  it('respects custom constraints', async () => {
    const availableSlots: LegacyTimeSlot[] = [
      { dayOfWeek: 1, startTime: '08:00', endTime: '08:40' },
      { dayOfWeek: 1, startTime: '09:00', endTime: '09:40' },
      { dayOfWeek: 2, startTime: '08:00', endTime: '08:40' },
    ];

    const assignments: LegacyAssignment[] = [
      { classId: 'c1', courseId: 'co1', teacherId: 't1' },
    ];

    // Custom constraint: block all Monday slots
    const result = await generateTimetableLegacy({
      termId: 'term1',
      classAssignments: assignments,
      availableSlots,
      constraints: [
        {
          type: 'teacher_availability',
          check: (_assignment, slot) => slot.dayOfWeek !== 1, // No Mondays
        },
      ],
    });

    expect(result).toHaveLength(1);
    expect(result[0].dayOfWeek).toBe(2); // Forced to Tuesday
  });

  it('optimizes schedule by sorting by day and time', async () => {
    const availableSlots: LegacyTimeSlot[] = [
      { dayOfWeek: 2, startTime: '09:00', endTime: '09:40' },
      { dayOfWeek: 1, startTime: '08:00', endTime: '08:40' },
      { dayOfWeek: 1, startTime: '09:00', endTime: '09:40' },
    ];

    const assignments: LegacyAssignment[] = [
      { classId: 'c1', courseId: 'co1', teacherId: 't1' },
      { classId: 'c2', courseId: 'co2', teacherId: 't2' },
      { classId: 'c3', courseId: 'co3', teacherId: 't3' },
    ];

    const result = await generateTimetableLegacy({
      termId: 'term1',
      classAssignments: assignments,
      availableSlots,
    });

    // Result should be sorted by day then time
    for (let i = 1; i < result.length; i++) {
      if (result[i].dayOfWeek === result[i - 1].dayOfWeek) {
        expect(result[i].startTime >= result[i - 1].startTime).toBe(true);
      } else {
        expect(result[i].dayOfWeek > result[i - 1].dayOfWeek).toBe(true);
      }
    }
  });
});
