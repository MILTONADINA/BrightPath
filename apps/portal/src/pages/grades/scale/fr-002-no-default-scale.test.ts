/**
 * FR-002 (BP-BLUEPRINT-0579-001): the Blueprint grade table and "4.0" never act
 * as defaults in the portal. Without a configured scale the answer is "not
 * configured"; nothing falls back to an invented letter or point value.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { calculateGrade, getGradingScale } from '@/lib/grades/autoCalculate';
import { gradeEntryScaleState } from '@/hooks/useGradeEntry/helpers';
import { scaleMaximumPoints } from './scaleIntervals';

const src = (path: string) => readFileSync(resolve(__dirname, '../../..', path), 'utf8');

describe('FR-002 no default grading scale in the portal', () => {
  it('answers not_configured when no scale is supplied, instead of a 4.0 table', () => {
    expect(calculateGrade(85, undefined)).toEqual({ status: 'not_configured', grade: null, points: null });
    expect(calculateGrade(85, null)).toEqual({ status: 'not_configured', grade: null, points: null });
    expect(calculateGrade(85, { system: 'percentage', scale: [] }).status).toBe('not_configured');
  });

  it('answers unmapped, never "F / 0.0", for a score no configured band covers', () => {
    const scale = { system: 'percentage' as const, scale: [{ min: 50, max: 100, grade: 'PASS', points: 1 }] };
    expect(calculateGrade(20, scale)).toEqual({ status: 'unmapped', grade: null, points: null });
    expect(calculateGrade(60, scale)).toEqual({ status: 'mapped', grade: 'PASS', points: 1 });
  });

  it('exposes no portal-side scale source', async () => {
    await expect(getGradingScale('tenant-1')).resolves.toBeNull();
  });

  it('tells grade entry the scale is not configured when no active band exists', () => {
    expect(gradeEntryScaleState(undefined)).toBe('not_configured');
    expect(gradeEntryScaleState([{ grade: 'A', min_score: 0, max_score: 100, points: 1, description: '', is_active: false }])).toBe('not_configured');
    expect(gradeEntryScaleState([{ grade: 'A', min_score: 0, max_score: 100, points: 1, description: '' }])).toBe('configured');
  });

  it('shows a scale maximum only from configured bands', () => {
    expect(scaleMaximumPoints(undefined)).toBeNull();
    expect(scaleMaximumPoints([])).toBeNull();
    expect(scaleMaximumPoints([{ points: '1.5' }, { points: '12' }, { points: '7' }])).toBe('12');
  });

  it('keeps DEFAULT_PERCENTAGE_SCALE and "Out of 4.0" out of the shipped sources', () => {
    expect(src('lib/grades/autoCalculate.ts')).not.toMatch(/const DEFAULT_PERCENTAGE_SCALE/);
    expect(src('lib/grades/autoCalculate.ts')).not.toMatch(/points:\s*4\.0/);
    const transcript = src('components/students/StudentTranscript.tsx');
    expect(transcript).not.toMatch(/Out of 4\.0/);
    expect(transcript).not.toMatch(/meanPoints \/ 3/);
  });
});
