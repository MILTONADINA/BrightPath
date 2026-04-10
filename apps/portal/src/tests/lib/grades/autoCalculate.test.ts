/**
 * Tests for lib/grades/autoCalculate.ts
 *
 * Tests calculateGrade with default and custom grading scales.
 * Also tests getGradingScale (async, returns default scale).
 * Pure utility — no mocks required.
 */

import { describe, it, expect } from 'vitest';
import { calculateGrade, getGradingScale, type GradingScale } from '@/lib/grades/autoCalculate';

describe('autoCalculate', () => {
  // ========== calculateGrade — default scale ==========
  describe('calculateGrade with default percentage scale', () => {
    it('returns A and 4.0 for score 100', () => {
      const result = calculateGrade(100);
      expect(result.grade).toBe('A');
      expect(result.points).toBe(4.0);
    });

    it('returns A and 4.0 for score 80 (lower boundary)', () => {
      const result = calculateGrade(80);
      expect(result.grade).toBe('A');
      expect(result.points).toBe(4.0);
    });

    it('returns B and 3.0 for score 75', () => {
      const result = calculateGrade(75);
      expect(result.grade).toBe('B');
      expect(result.points).toBe(3.0);
    });

    it('returns B and 3.0 for score 70 (lower boundary)', () => {
      const result = calculateGrade(70);
      expect(result.grade).toBe('B');
      expect(result.points).toBe(3.0);
    });

    it('returns B and 3.0 for score 79 (upper boundary)', () => {
      const result = calculateGrade(79);
      expect(result.grade).toBe('B');
    });

    it('returns C and 2.0 for score 65', () => {
      const result = calculateGrade(65);
      expect(result.grade).toBe('C');
      expect(result.points).toBe(2.0);
    });

    it('returns D and 1.0 for score 55', () => {
      const result = calculateGrade(55);
      expect(result.grade).toBe('D');
      expect(result.points).toBe(1.0);
    });

    it('returns F and 0.0 for score 0', () => {
      const result = calculateGrade(0);
      expect(result.grade).toBe('F');
      expect(result.points).toBe(0.0);
    });

    it('returns F and 0.0 for score 49 (upper F boundary)', () => {
      const result = calculateGrade(49);
      expect(result.grade).toBe('F');
      expect(result.points).toBe(0.0);
    });

    it('returns F fallback for score outside any range (e.g. -1)', () => {
      const result = calculateGrade(-1);
      expect(result.grade).toBe('F');
      expect(result.points).toBe(0.0);
    });
  });

  // ========== calculateGrade — custom scale ==========
  describe('calculateGrade with custom grading scale', () => {
    const customScale: GradingScale = {
      system: 'percentage',
      scale: [
        { min: 75, max: 100, grade: 'Distinction', points: 5.0 },
        { min: 50, max: 74, grade: 'Merit', points: 3.5 },
        { min: 0, max: 49, grade: 'Pass', points: 2.0 },
      ],
    };

    it('returns Distinction for score 80', () => {
      const result = calculateGrade(80, customScale);
      expect(result.grade).toBe('Distinction');
      expect(result.points).toBe(5.0);
    });

    it('returns Merit for score 60', () => {
      const result = calculateGrade(60, customScale);
      expect(result.grade).toBe('Merit');
      expect(result.points).toBe(3.5);
    });

    it('returns Pass for score 30', () => {
      const result = calculateGrade(30, customScale);
      expect(result.grade).toBe('Pass');
    });

    it('returns F fallback when score is outside all ranges', () => {
      const result = calculateGrade(150, customScale);
      expect(result.grade).toBe('F');
    });
  });

  // ========== calculateGrade — letter system ==========
  describe('calculateGrade with letter system scale', () => {
    const letterScale: GradingScale = {
      system: 'letter',
      scale: [
        { min: 90, max: 100, grade: 'A+', points: 4.3 },
        { min: 85, max: 89, grade: 'A', points: 4.0 },
        { min: 80, max: 84, grade: 'A-', points: 3.7 },
      ],
    };

    it('matches letter grade range correctly', () => {
      const result = calculateGrade(92, letterScale);
      expect(result.grade).toBe('A+');
    });

    it('falls back to F when no range matches', () => {
      const result = calculateGrade(50, letterScale);
      expect(result.grade).toBe('F');
    });
  });

  // ========== calculateGrade — scale without points ==========
  describe('calculateGrade with scale entries missing points', () => {
    const noPointsScale: GradingScale = {
      system: 'percentage',
      scale: [
        { min: 50, max: 100, grade: 'Pass' },
        { min: 0, max: 49, grade: 'Fail' },
      ],
    };

    it('returns null for points when not defined', () => {
      const result = calculateGrade(75, noPointsScale);
      expect(result.grade).toBe('Pass');
      expect(result.points).toBeNull();
    });
  });

  // ========== getGradingScale ==========
  describe('getGradingScale', () => {
    it('returns a GradingScale with percentage system', async () => {
      const scale = await getGradingScale('tenant-1');
      expect(scale.system).toBe('percentage');
      expect(Array.isArray(scale.scale)).toBe(true);
      expect(scale.scale.length).toBeGreaterThan(0);
    });

    it('returned scale includes A and F grades', async () => {
      const scale = await getGradingScale('tenant-1');
      const grades = scale.scale.map(s => s.grade);
      expect(grades).toContain('A');
      expect(grades).toContain('F');
    });

    it('scale ranges are ordered from highest to lowest', async () => {
      const scale = await getGradingScale('tenant-1');
      for (let i = 0; i < scale.scale.length - 1; i++) {
        expect(scale.scale[i].min).toBeGreaterThan(scale.scale[i + 1].min);
      }
    });
  });
});
