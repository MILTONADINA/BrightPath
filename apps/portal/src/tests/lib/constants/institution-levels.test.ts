import { describe, it, expect } from 'vitest';
import { INSTITUTION_LEVELS } from '@/lib/constants/institution-levels';

describe('INSTITUTION_LEVELS', () => {
  it('is an array', () => {
    expect(Array.isArray(INSTITUTION_LEVELS)).toBe(true);
  });

  it('has 8 levels', () => {
    expect(INSTITUTION_LEVELS.length).toBe(8);
  });

  it('contains pre-primary', () => {
    const values = INSTITUTION_LEVELS.map((l) => l.value);
    expect(values).toContain('pre-primary');
  });

  it('contains primary', () => {
    const values = INSTITUTION_LEVELS.map((l) => l.value);
    expect(values).toContain('primary');
  });

  it('contains junior-secondary', () => {
    const values = INSTITUTION_LEVELS.map((l) => l.value);
    expect(values).toContain('junior-secondary');
  });

  it('contains secondary', () => {
    const values = INSTITUTION_LEVELS.map((l) => l.value);
    expect(values).toContain('secondary');
  });

  it('contains tvet', () => {
    const values = INSTITUTION_LEVELS.map((l) => l.value);
    expect(values).toContain('tvet');
  });

  it('contains tertiary', () => {
    const values = INSTITUTION_LEVELS.map((l) => l.value);
    expect(values).toContain('tertiary');
  });

  it('contains university', () => {
    const values = INSTITUTION_LEVELS.map((l) => l.value);
    expect(values).toContain('university');
  });

  it('contains postgraduate', () => {
    const values = INSTITUTION_LEVELS.map((l) => l.value);
    expect(values).toContain('postgraduate');
  });

  it('every entry has value and label', () => {
    expect(INSTITUTION_LEVELS.length).toBeGreaterThan(0);
    for (const level of INSTITUTION_LEVELS) {
      expect(typeof level.value).toBe('string');
      expect(typeof level.label).toBe('string');
      expect(level.value.length).toBeGreaterThan(0);
      expect(level.label.length).toBeGreaterThan(0);
    }
  });

  it('all values are unique', () => {
    const values = INSTITUTION_LEVELS.map((l) => l.value);
    const unique = new Set(values);
    expect(unique.size).toBe(values.length);
  });

  it('all labels are unique', () => {
    const labels = INSTITUTION_LEVELS.map((l) => l.label);
    const unique = new Set(labels);
    expect(unique.size).toBe(labels.length);
  });

  it('pre-primary label mentions Kindergarten', () => {
    const prePrimary = INSTITUTION_LEVELS.find((l) => l.value === 'pre-primary');
    expect(prePrimary?.label).toContain('Kindergarten');
  });

  it('tvet label mentions Vocational', () => {
    const tvet = INSTITUTION_LEVELS.find((l) => l.value === 'tvet');
    expect(tvet?.label).toMatch(/vocational/i);
  });
});
