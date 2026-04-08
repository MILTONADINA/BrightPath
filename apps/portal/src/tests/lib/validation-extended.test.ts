/**
 * Extended tests for validation.ts — pure validation utilities
 *
 * Tests createPasswordSchema, createStudentIdSchema, createEmployeeNumberSchema,
 * createAdmissionNumberSchema, phoneSchema, createEmailSchema,
 * getPasswordStrength, checkPasswordRequirements.
 */

import { describe, it, expect } from 'vitest';
import {
  createPasswordSchema,
  createStudentIdSchema,
  createEmployeeNumberSchema,
  createAdmissionNumberSchema,
  phoneSchema,
  createEmailSchema,
  getPasswordStrength,
  checkPasswordRequirements,
} from '@/lib/validation';

describe('validation utilities', () => {
  // ==========================================================================
  // createPasswordSchema
  // ==========================================================================

  describe('createPasswordSchema', () => {
    it('should accept strong passwords with defaults', () => {
      const schema = createPasswordSchema();
      expect(() => schema.parse('MyP@ss123')).not.toThrow();
    });

    it('should reject short passwords', () => {
      const schema = createPasswordSchema();
      expect(() => schema.parse('Aa1!')).toThrow();
    });

    it('should reject passwords without uppercase', () => {
      const schema = createPasswordSchema();
      expect(() => schema.parse('mypassword1!')).toThrow();
    });

    it('should reject passwords without numbers', () => {
      const schema = createPasswordSchema();
      expect(() => schema.parse('MyPassword!')).toThrow();
    });

    it('should reject passwords without special characters', () => {
      const schema = createPasswordSchema();
      expect(() => schema.parse('MyPassword1')).toThrow();
    });

    it('should accept custom minimum length', () => {
      const schema = createPasswordSchema({ min_length: 12 });
      expect(() => schema.parse('Short1!')).toThrow();
      expect(() => schema.parse('LongerPassword1!')).not.toThrow();
    });

    it('should allow disabling uppercase requirement', () => {
      const schema = createPasswordSchema({ require_uppercase: false });
      expect(() => schema.parse('lowercase1!')).not.toThrow();
    });

    it('should allow disabling number requirement', () => {
      const schema = createPasswordSchema({ require_number: false });
      expect(() => schema.parse('Password!@')).not.toThrow();
    });

    it('should allow disabling symbol requirement', () => {
      const schema = createPasswordSchema({ require_symbol: false });
      expect(() => schema.parse('Password123')).not.toThrow();
    });

    it('should allow all requirements disabled', () => {
      const schema = createPasswordSchema({
        require_uppercase: false,
        require_number: false,
        require_symbol: false,
        min_length: 4,
      });
      expect(() => schema.parse('test')).not.toThrow();
    });
  });

  // ==========================================================================
  // createStudentIdSchema
  // ==========================================================================

  describe('createStudentIdSchema', () => {
    it('should validate 4-digit student IDs by default', () => {
      const schema = createStudentIdSchema();
      expect(() => schema.parse('1234')).not.toThrow();
    });

    it('should reject non-numeric student IDs', () => {
      const schema = createStudentIdSchema();
      expect(() => schema.parse('abcd')).toThrow();
    });

    it('should reject wrong length', () => {
      const schema = createStudentIdSchema();
      expect(() => schema.parse('123')).toThrow();
      expect(() => schema.parse('12345')).toThrow();
    });

    it('should accept custom length', () => {
      const schema = createStudentIdSchema({ length: 6 });
      expect(() => schema.parse('123456')).not.toThrow();
      expect(() => schema.parse('1234')).toThrow();
    });
  });

  // ==========================================================================
  // createEmployeeNumberSchema
  // ==========================================================================

  describe('createEmployeeNumberSchema', () => {
    it('should validate alphanumeric employee numbers', () => {
      const schema = createEmployeeNumberSchema();
      expect(() => schema.parse('EMP001')).not.toThrow();
    });

    it('should reject too short employee numbers', () => {
      const schema = createEmployeeNumberSchema();
      expect(() => schema.parse('AB')).toThrow();
    });

    it('should reject too long employee numbers', () => {
      const schema = createEmployeeNumberSchema();
      expect(() => schema.parse('ABCDEFGHIJK')).toThrow(); // >10
    });

    it('should reject non-alphanumeric characters', () => {
      const schema = createEmployeeNumberSchema();
      expect(() => schema.parse('EMP-001')).toThrow();
      expect(() => schema.parse('EMP 001')).toThrow();
    });

    it('should accept custom min/max length', () => {
      const schema = createEmployeeNumberSchema({ min_length: 2, max_length: 5 });
      expect(() => schema.parse('AB')).not.toThrow();
      expect(() => schema.parse('ABCDE')).not.toThrow();
      expect(() => schema.parse('ABCDEF')).toThrow();
    });
  });

  // ==========================================================================
  // createAdmissionNumberSchema
  // ==========================================================================

  describe('createAdmissionNumberSchema', () => {
    it('should validate alphanumeric admission numbers with hyphens', () => {
      const schema = createAdmissionNumberSchema();
      expect(() => schema.parse('ADM-2025')).not.toThrow();
      expect(() => schema.parse('ADM2025001')).not.toThrow();
    });

    it('should reject too short values', () => {
      const schema = createAdmissionNumberSchema();
      expect(() => schema.parse('AB')).toThrow();
    });

    it('should reject too long values', () => {
      const schema = createAdmissionNumberSchema();
      expect(() => schema.parse('A'.repeat(16))).toThrow();
    });

    it('should reject special characters other than hyphens', () => {
      const schema = createAdmissionNumberSchema();
      expect(() => schema.parse('ADM@2025')).toThrow();
      expect(() => schema.parse('ADM 2025')).toThrow();
    });

    it('should accept custom min/max length', () => {
      const schema = createAdmissionNumberSchema({ min_length: 2, max_length: 20 });
      expect(() => schema.parse('AB')).not.toThrow();
      expect(() => schema.parse('A'.repeat(20))).not.toThrow();
    });
  });

  // ==========================================================================
  // phoneSchema
  // ==========================================================================

  describe('phoneSchema', () => {
    it('should accept valid E.164 phone numbers', () => {
      expect(() => phoneSchema.parse('+254712345678')).not.toThrow();
      expect(() => phoneSchema.parse('+12025551234')).not.toThrow();
    });

    it('should accept without plus prefix', () => {
      expect(() => phoneSchema.parse('254712345678')).not.toThrow();
    });

    it('should accept empty string', () => {
      expect(() => phoneSchema.parse('')).not.toThrow();
    });

    it('should accept undefined (optional)', () => {
      expect(() => phoneSchema.parse(undefined)).not.toThrow();
    });

    it('should reject invalid phone numbers', () => {
      expect(() => phoneSchema.parse('abc')).toThrow();
      expect(() => phoneSchema.parse('+0123456789')).toThrow(); // starts with 0 after +
    });

    it('should reject too short numbers', () => {
      expect(() => phoneSchema.parse('+1')).toThrow();
    });
  });

  // ==========================================================================
  // createEmailSchema
  // ==========================================================================

  describe('createEmailSchema', () => {
    it('should validate standard emails', () => {
      const schema = createEmailSchema();
      expect(() => schema.parse('user@example.com')).not.toThrow();
      expect(() => schema.parse('test.user@domain.co.ke')).not.toThrow();
    });

    it('should reject invalid emails', () => {
      const schema = createEmailSchema();
      expect(() => schema.parse('invalid')).toThrow();
      expect(() => schema.parse('@no-user.com')).toThrow();
    });

    it('should validate with domain restriction', () => {
      const schema = createEmailSchema({
        enabled: true,
        domains: ['school.edu', 'academy.org'],
      });

      expect(() => schema.parse('teacher@school.edu')).not.toThrow();
      expect(() => schema.parse('admin@academy.org')).not.toThrow();
    });

    it('should reject emails from non-approved domains', () => {
      const schema = createEmailSchema({
        enabled: true,
        domains: ['school.edu'],
      });

      expect(() => schema.parse('user@gmail.com')).toThrow();
    });

    it('should not restrict domains when disabled', () => {
      const schema = createEmailSchema({ enabled: false, domains: ['school.edu'] });
      expect(() => schema.parse('user@gmail.com')).not.toThrow();
    });

    it('should not restrict when no domains list', () => {
      const schema = createEmailSchema({ enabled: true, domains: [] });
      expect(() => schema.parse('user@anything.com')).not.toThrow();
    });
  });

  // ==========================================================================
  // getPasswordStrength
  // ==========================================================================

  describe('getPasswordStrength', () => {
    it('should return Weak for simple passwords', () => {
      const result = getPasswordStrength('abc');
      expect(result.label).toBe('Weak');
      expect(result.score).toBeLessThanOrEqual(2);
    });

    it('should return Strong for complex passwords', () => {
      const result = getPasswordStrength('MyC0mpl3x!P@ss');
      expect(result.label).toBe('Strong');
      expect(result.score).toBe(5);
    });

    it('should give higher score for length >= 8', () => {
      const short = getPasswordStrength('ab');
      const long = getPasswordStrength('abcdefgh');
      expect(long.score).toBeGreaterThan(short.score);
    });

    it('should give higher score for length >= 12', () => {
      const eight = getPasswordStrength('abcdefgh');
      const twelve = getPasswordStrength('abcdefghijkl');
      expect(twelve.score).toBeGreaterThan(eight.score);
    });

    it('should reward mixed case', () => {
      const lower = getPasswordStrength('abcdefgh');
      const mixed = getPasswordStrength('abcDefGh');
      expect(mixed.score).toBeGreaterThan(lower.score);
    });

    it('should reward numbers', () => {
      const noNum = getPasswordStrength('abcdefgh');
      const withNum = getPasswordStrength('abcdef1h');
      expect(withNum.score).toBeGreaterThan(noNum.score);
    });

    it('should reward special characters', () => {
      const noSpecial = getPasswordStrength('abcdefgh');
      const withSpecial = getPasswordStrength('abcdef!h');
      expect(withSpecial.score).toBeGreaterThan(noSpecial.score);
    });

    it('should return appropriate color for each level', () => {
      expect(getPasswordStrength('ab').color).toContain('destructive');
      expect(getPasswordStrength('MyC0mpl3x!P@ss').color).toContain('success');
    });

    it('should return Fair for medium passwords', () => {
      // 3 criteria: length >= 8, mixed case, number = score 3
      const result = getPasswordStrength('Abcde1gh');
      expect(result.label).toBe('Fair');
    });
  });

  // ==========================================================================
  // checkPasswordRequirements
  // ==========================================================================

  describe('checkPasswordRequirements', () => {
    it('should check all requirements with defaults', () => {
      const result = checkPasswordRequirements('MyPass1!');

      expect(result.minLength.met).toBe(true);
      expect(result.uppercase.met).toBe(true);
      expect(result.number.met).toBe(true);
      expect(result.symbol.met).toBe(true);
    });

    it('should identify unmet requirements', () => {
      const result = checkPasswordRequirements('short');

      expect(result.minLength.met).toBe(false);
      expect(result.uppercase.met).toBe(false);
      expect(result.number.met).toBe(false);
      expect(result.symbol.met).toBe(false);
    });

    it('should return labels for each requirement', () => {
      const result = checkPasswordRequirements('test');

      expect(result.minLength.label).toContain('8 characters');
      expect(result.uppercase.label).toContain('uppercase');
      expect(result.number.label).toContain('number');
      expect(result.symbol.label).toContain('special');
    });

    it('should respect custom minimum length', () => {
      const result = checkPasswordRequirements('test', { min_length: 3 });
      expect(result.minLength.met).toBe(true);
      expect(result.minLength.label).toContain('3 characters');
    });

    it('should skip uppercase when not required', () => {
      const result = checkPasswordRequirements('lowercase1!', { require_uppercase: false });
      expect(result.uppercase.met).toBe(true);
    });

    it('should skip number when not required', () => {
      const result = checkPasswordRequirements('Password!', { require_number: false });
      expect(result.number.met).toBe(true);
    });

    it('should skip symbol when not required', () => {
      const result = checkPasswordRequirements('Password1', { require_symbol: false });
      expect(result.symbol.met).toBe(true);
    });

    it('should handle empty password', () => {
      const result = checkPasswordRequirements('');

      expect(result.minLength.met).toBe(false);
      expect(result.uppercase.met).toBe(false);
      expect(result.number.met).toBe(false);
      expect(result.symbol.met).toBe(false);
    });
  });
});
