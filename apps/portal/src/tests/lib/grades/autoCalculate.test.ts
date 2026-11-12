/**
 * Tests for lib/grades/autoCalculate.ts after FR-002 (feature 90):
 * there is no default grading scale and no "F / 0.0" fallback. A missing scale
 * is `not_configured`; an input no band covers is `unmapped`.
 * Pure utility, no mocks required.
 */

import { describe, it, expect } from 'vitest';
import { calculateGrade, getGradingScale, type GradingScale } from '@/lib/grades/autoCalculate';

describe('autoCalculate', () => {
  describe('calculateGrade without a configured scale', () => {
    it('returns not_configured when no scale is given', () => {
      expect(calculateGrade(100, null)).toEqual({ status: 'not_configured', grade: null, points: null });
      expect(calculateGrade(0, undefined)).toEqual({ status: 'not_configured', grade: null, points: null });
    });

    it('returns not_configured for an empty scale', () => {
      const empty: GradingScale = { system: 'percentage', scale: [] };
      expect(calculateGrade(80, empty).status).toBe('not_configured');
    });
  });

  describe('calculateGrade with a configured scale', () => {
    const customScale: GradingScale = {
      system: 'percentage',
      scale: [
        { min: 75, max: 100, grade: 'Distinction', points: 5.0 },
        { min: 50, max: 74, grade: 'Merit', points: 3.5 },
        { min: 0, max: 49, grade: 'Pass', points: 2.0 },
      ],
    };

    it('maps a score to the configured band', () => {
      expect(calculateGrade(80, customScale)).toEqual({ status: 'mapped', grade: 'Distinction', points: 5.0 });
      expect(calculateGrade(60, customScale)).toEqual({ status: 'mapped', grade: 'Merit', points: 3.5 });
      expect(calculateGrade(30, customScale).grade).toBe('Pass');
    });

    it('returns unmapped, never an invented F, when no band covers the score', () => {
      expect(calculateGrade(150, customScale)).toEqual({ status: 'unmapped', grade: null, points: null });
      expect(calculateGrade(-1, customScale).status).toBe('unmapped');
    });

    it('returns null points when the band defines none', () => {
      const noPoints: GradingScale = {
        system: 'percentage',
        scale: [
          { min: 50, max: 100, grade: 'Pass' },
          { min: 0, max: 49, grade: 'Fail' },
        ],
      };
      expect(calculateGrade(75, noPoints)).toEqual({ status: 'mapped', grade: 'Pass', points: null });
    });

    it('matches a letter-system band and reports unmapped outside it', () => {
      const letterScale: GradingScale = {
        system: 'letter',
        scale: [
          { min: 90, max: 100, grade: 'A+', points: 4.3 },
          { min: 85, max: 89, grade: 'A', points: 4.0 },
        ],
      };
      expect(calculateGrade(92, letterScale).grade).toBe('A+');
      expect(calculateGrade(50, letterScale).status).toBe('unmapped');
    });
  });

  describe('getGradingScale', () => {
    it('resolves null: the portal has no scale source of its own', async () => {
      await expect(getGradingScale('tenant-1')).resolves.toBeNull();
    });
  });
});
