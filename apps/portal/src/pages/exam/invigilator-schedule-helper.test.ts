import { describe, it, expect } from 'vitest';
import { formatDbTime } from './invigilator-schedule-helper';

describe('formatDbTime', () => {
  it('reads HH:mm from an ISO timestamp without shifting it through the local timezone', () => {
    expect(formatDbTime('2026-11-02T09:30:00Z')).toBe('09:30');
  });

  it('reads HH:mm from a bare time-of-day string', () => {
    expect(formatDbTime('14:05:00')).toBe('14:05');
  });

  it('returns an empty string for a missing time', () => {
    expect(formatDbTime(null)).toBe('');
    expect(formatDbTime(undefined)).toBe('');
  });
});
