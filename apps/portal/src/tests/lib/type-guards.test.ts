import { describe, it, expect } from 'vitest';
import {
  isValidDate,
  isNonEmptyString,
  isUUID,
  isEmail,
  isValidNumber,
  isPositiveNumber,
  isInteger,
  isArray,
  isNonEmptyArray,
  isPlainObject,
  isNullish,
  hasProperty,
  assertDefined,
  isSupabaseError,
  isInvoiceStatus,
  isPaymentStatus,
  isAppRole,
} from '@/lib/type-guards';

describe('Type Guards', () => {
  describe('isValidDate', () => {
    it('validates Date objects', () => {
      expect(isValidDate(new Date())).toBe(true);
      expect(isValidDate(new Date('2024-01-01'))).toBe(true);
      expect(isValidDate(new Date('invalid'))).toBe(false);
      expect(isValidDate('2024-01-01')).toBe(false);
      expect(isValidDate(null)).toBe(false);
    });
  });

  describe('isNonEmptyString', () => {
    it('validates non-empty strings', () => {
      expect(isNonEmptyString('hello')).toBe(true);
      expect(isNonEmptyString('')).toBe(false);
      expect(isNonEmptyString('   ')).toBe(false);
      expect(isNonEmptyString(null)).toBe(false);
      expect(isNonEmptyString(123)).toBe(false);
    });
  });

  describe('isUUID', () => {
    it('validates UUID format', () => {
      expect(isUUID('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
      expect(isUUID('not-a-uuid')).toBe(false);
      expect(isUUID('550e8400-e29b-41d4-a716')).toBe(false);
      expect(isUUID(null)).toBe(false);
    });
  });

  describe('isEmail', () => {
    it('validates email format', () => {
      expect(isEmail('test@example.com')).toBe(true);
      expect(isEmail('user+tag@domain.co.uk')).toBe(true);
      expect(isEmail('invalid')).toBe(false);
      expect(isEmail('@example.com')).toBe(false);
      expect(isEmail('test@')).toBe(false);
    });
  });

  describe('isValidNumber', () => {
    it('validates finite numbers', () => {
      expect(isValidNumber(42)).toBe(true);
      expect(isValidNumber(0)).toBe(true);
      expect(isValidNumber(-10.5)).toBe(true);
      expect(isValidNumber(NaN)).toBe(false);
      expect(isValidNumber(Infinity)).toBe(false);
      expect(isValidNumber('42')).toBe(false);
    });
  });

  describe('isPositiveNumber', () => {
    it('validates positive numbers', () => {
      expect(isPositiveNumber(42)).toBe(true);
      expect(isPositiveNumber(0.1)).toBe(true);
      expect(isPositiveNumber(0)).toBe(false);
      expect(isPositiveNumber(-5)).toBe(false);
    });
  });

  describe('isInteger', () => {
    it('validates integers', () => {
      expect(isInteger(42)).toBe(true);
      expect(isInteger(0)).toBe(true);
      expect(isInteger(-10)).toBe(true);
      expect(isInteger(10.5)).toBe(false);
      expect(isInteger('10')).toBe(false);
    });
  });

  describe('isArray', () => {
    it('validates arrays', () => {
      expect(isArray([])).toBe(true);
      expect(isArray([1, 2, 3])).toBe(true);
      expect(isArray('not array')).toBe(false);
      expect(isArray(null)).toBe(false);
    });
  });

  describe('isNonEmptyArray', () => {
    it('validates non-empty arrays', () => {
      expect(isNonEmptyArray([1])).toBe(true);
      expect(isNonEmptyArray([1, 2, 3])).toBe(true);
      expect(isNonEmptyArray([])).toBe(false);
      expect(isNonEmptyArray(null)).toBe(false);
    });
  });

  describe('isPlainObject', () => {
    it('validates plain objects', () => {
      expect(isPlainObject({})).toBe(true);
      expect(isPlainObject({ key: 'value' })).toBe(true);
      expect(isPlainObject([])).toBe(false);
      expect(isPlainObject(null)).toBe(false);
      expect(isPlainObject(new Date())).toBe(false);
    });
  });

  describe('isNullish', () => {
    it('validates null and undefined', () => {
      expect(isNullish(null)).toBe(true);
      expect(isNullish(undefined)).toBe(true);
      expect(isNullish(0)).toBe(false);
      expect(isNullish('')).toBe(false);
      expect(isNullish(false)).toBe(false);
    });
  });

  describe('hasProperty', () => {
    it('checks object properties', () => {
      const obj = { name: 'test', value: 42 };
      expect(hasProperty(obj, 'name')).toBe(true);
      expect(hasProperty(obj, 'value')).toBe(true);
      expect(hasProperty(obj, 'missing')).toBe(false);
      expect(hasProperty(null, 'any')).toBe(false);
    });
  });

  describe('assertDefined', () => {
    it('throws on null/undefined', () => {
      expect(() => assertDefined(null)).toThrow();
      expect(() => assertDefined(undefined)).toThrow();
      expect(() => assertDefined(null, 'Custom message')).toThrow('Custom message');
    });

    it('does not throw on defined values', () => {
      expect(() => assertDefined(0)).not.toThrow();
      expect(() => assertDefined('')).not.toThrow();
      expect(() => assertDefined(false)).not.toThrow();
      expect(() => assertDefined({})).not.toThrow();
    });
  });

  describe('isSupabaseError', () => {
    it('validates Supabase error shape', () => {
      expect(isSupabaseError({ message: 'Error' })).toBe(true);
      expect(isSupabaseError({ message: 'Error', code: '23505' })).toBe(true);
      expect(isSupabaseError({})).toBe(false);
      expect(isSupabaseError(null)).toBe(false);
      expect(isSupabaseError('error string')).toBe(false);
    });
  });

  describe('isInvoiceStatus', () => {
    it('validates invoice status values', () => {
      expect(isInvoiceStatus('paid')).toBe(true);
      expect(isInvoiceStatus('pending')).toBe(true);
      expect(isInvoiceStatus('overdue')).toBe(true);
      expect(isInvoiceStatus('invalid')).toBe(false);
      expect(isInvoiceStatus(null)).toBe(false);
    });
  });

  describe('isPaymentStatus', () => {
    it('validates payment status values', () => {
      expect(isPaymentStatus('pending')).toBe(true);
      expect(isPaymentStatus('completed')).toBe(true);
      expect(isPaymentStatus('failed')).toBe(true);
      expect(isPaymentStatus('invalid')).toBe(false);
    });
  });

  describe('isAppRole', () => {
    it('validates app role values', () => {
      expect(isAppRole('admin')).toBe(true);
      expect(isAppRole('teacher')).toBe(true);
      expect(isAppRole('student')).toBe(true);
      expect(isAppRole('invalid')).toBe(false);
      expect(isAppRole(null)).toBe(false);
    });
  });
});
