import { describe, expect, it } from 'vitest';
import type { GradeScaleItem } from '@/lib/api/grades';
import { letterFromScale } from './letter-from-scale';

function band(grade: string, min_score: number, extra: Partial<GradeScaleItem> = {}): GradeScaleItem {
  return { grade, min_score, max_score: 100, points: 0, description: '', ...extra };
}

const SCALE = [band('A', 80), band('B', 60), band('C', 0)];

describe('letterFromScale', () => {
  it('letters a percentage with the highest band whose lower bound it meets', () => {
    expect(letterFromScale(85, SCALE)).toBe('A');
    expect(letterFromScale(72, SCALE)).toBe('B');
    expect(letterFromScale(59.9, SCALE)).toBe('C');
  });

  it('treats each lower bound as inclusive', () => {
    expect(letterFromScale(80, SCALE)).toBe('A');
    expect(letterFromScale(60, SCALE)).toBe('B');
  });

  it('never awards a retired band or a band with a blank grade label', () => {
    const scale = [band('A', 80, { is_active: false }), band('B', 60), band('  ', 90)];
    expect(letterFromScale(95, scale)).toBe('B');
  });

  it('returns null when no scale is configured, so callers show the percentage alone', () => {
    expect(letterFromScale(85, undefined)).toBeNull();
    expect(letterFromScale(85, null)).toBeNull();
    expect(letterFromScale(85, [])).toBeNull();
  });
});
