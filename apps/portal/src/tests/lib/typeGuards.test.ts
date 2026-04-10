import { describe, it, expect } from 'vitest';
import {
  isString,
  isNumber,
  isBoolean,
  isDate,
  isNullish,
  isArray,
  isObject,
  isUUID,
  assertUUID,
  isEmail,
  isUserRole,
  isUserStatus,
  isRiskLevel,
  isProfile,
  safeParseJSON,
  safeGet,
  assertDefined,
  ensureDefined,
  isSupabaseError,
  extractSupabaseData,
  extractSupabaseArray,
} from '@/lib/typeGuards';

const VALID_UUID = '550e8400-e29b-41d4-a716-446655440000';

describe('typeGuards', () => {
  describe('isString', () => {
    it('returns true for strings', () => {
      expect(isString('hello')).toBe(true);
      expect(isString('')).toBe(true);
    });
    it('returns false for non-strings', () => {
      expect(isString(42)).toBe(false);
      expect(isString(null)).toBe(false);
      expect(isString(undefined)).toBe(false);
      expect(isString([])).toBe(false);
    });
  });

  describe('isNumber', () => {
    it('returns true for finite numbers', () => {
      expect(isNumber(0)).toBe(true);
      expect(isNumber(-5.5)).toBe(true);
    });
    it('returns false for NaN and non-numbers', () => {
      expect(isNumber(NaN)).toBe(false);
      expect(isNumber('1')).toBe(false);
      expect(isNumber(null)).toBe(false);
    });
  });

  describe('isBoolean', () => {
    it('returns true for booleans', () => {
      expect(isBoolean(true)).toBe(true);
      expect(isBoolean(false)).toBe(true);
    });
    it('returns false for non-booleans', () => {
      expect(isBoolean(0)).toBe(false);
      expect(isBoolean('')).toBe(false);
      expect(isBoolean(null)).toBe(false);
    });
  });

  describe('isDate', () => {
    it('returns true for valid Date', () => {
      expect(isDate(new Date())).toBe(true);
    });
    it('returns false for invalid Date or non-Date', () => {
      expect(isDate(new Date('invalid'))).toBe(false);
      expect(isDate('2024-01-01')).toBe(false);
      expect(isDate(null)).toBe(false);
    });
  });

  describe('isNullish', () => {
    it('returns true for null and undefined', () => {
      expect(isNullish(null)).toBe(true);
      expect(isNullish(undefined)).toBe(true);
    });
    it('returns false for falsy non-nullish', () => {
      expect(isNullish(0)).toBe(false);
      expect(isNullish('')).toBe(false);
      expect(isNullish(false)).toBe(false);
    });
  });

  describe('isArray', () => {
    it('validates plain arrays', () => {
      expect(isArray([1, 2, 3])).toBe(true);
      expect(isArray([])).toBe(true);
    });
    it('validates arrays with item guard', () => {
      expect(isArray([1, 2, 3], isNumber)).toBe(true);
      expect(isArray([1, 'two', 3], isNumber)).toBe(false);
    });
    it('returns false for non-arrays', () => {
      expect(isArray('abc')).toBe(false);
      expect(isArray(null)).toBe(false);
      expect(isArray({ length: 0 })).toBe(false);
    });
  });

  describe('isObject', () => {
    it('returns true for plain objects', () => {
      expect(isObject({})).toBe(true);
      expect(isObject({ a: 1 })).toBe(true);
    });
    it('returns false for arrays, null, and primitives', () => {
      expect(isObject([])).toBe(false);
      expect(isObject(null)).toBe(false);
      expect(isObject('string')).toBe(false);
    });
  });

  describe('isUUID', () => {
    it('validates correctly formatted UUID', () => {
      expect(isUUID(VALID_UUID)).toBe(true);
    });
    it('rejects malformed UUIDs', () => {
      expect(isUUID('not-a-uuid')).toBe(false);
      expect(isUUID('550e8400-e29b-41d4-a716')).toBe(false);
      expect(isUUID(null)).toBe(false);
    });
  });

  describe('assertUUID', () => {
    it('does not throw for valid UUID', () => {
      expect(() => assertUUID(VALID_UUID)).not.toThrow();
    });
    it('throws TypeError for invalid UUID', () => {
      expect(() => assertUUID('bad')).toThrow(TypeError);
      expect(() => assertUUID(null, 'myId')).toThrow('myId');
    });
  });

  describe('isEmail', () => {
    it('validates email addresses', () => {
      expect(isEmail('user@example.com')).toBe(true);
      expect(isEmail('admin+tag@school.ac.ke')).toBe(true);
    });
    it('rejects invalid emails', () => {
      expect(isEmail('not-email')).toBe(false);
      expect(isEmail('@example.com')).toBe(false);
      expect(isEmail(null)).toBe(false);
    });
  });

  describe('isUserRole', () => {
    it('accepts valid roles', () => {
      expect(isUserRole('admin')).toBe(true);
      expect(isUserRole('teacher')).toBe(true);
      expect(isUserRole('platform_admin')).toBe(true);
      expect(isUserRole('student')).toBe(true);
      expect(isUserRole('lecturer')).toBe(true);
    });
    it('rejects invalid roles', () => {
      expect(isUserRole('superuser')).toBe(false);
      expect(isUserRole('')).toBe(false);
      expect(isUserRole(null)).toBe(false);
    });
  });

  describe('isUserStatus', () => {
    it('accepts valid statuses', () => {
      expect(isUserStatus('active')).toBe(true);
      expect(isUserStatus('inactive')).toBe(true);
      expect(isUserStatus('suspended')).toBe(true);
      expect(isUserStatus('pending')).toBe(true);
    });
    it('rejects invalid statuses', () => {
      expect(isUserStatus('deleted')).toBe(false);
      expect(isUserStatus(null)).toBe(false);
    });
  });

  describe('isRiskLevel', () => {
    it('accepts valid risk levels', () => {
      expect(isRiskLevel('low')).toBe(true);
      expect(isRiskLevel('moderate')).toBe(true);
      expect(isRiskLevel('high')).toBe(true);
      expect(isRiskLevel('critical')).toBe(true);
    });
    it('rejects invalid risk levels', () => {
      expect(isRiskLevel('extreme')).toBe(false);
      expect(isRiskLevel(null)).toBe(false);
    });
  });

  describe('isProfile', () => {
    const validProfile = {
      id: VALID_UUID,
      tenant_id: VALID_UUID,
      first_name: 'Jane',
      last_name: 'Wanjiru',
      email: 'jane@school.ac.ke',
      role: 'teacher',
      status: 'active',
    };

    it('returns true for a valid profile', () => {
      expect(isProfile(validProfile)).toBe(true);
    });

    it('returns false when required fields are missing', () => {
      const { email, ...noEmail } = validProfile;
      expect(isProfile(noEmail)).toBe(false);
    });

    it('returns false for invalid role', () => {
      expect(isProfile({ ...validProfile, role: 'boss' })).toBe(false);
    });

    it('returns false for non-objects', () => {
      expect(isProfile(null)).toBe(false);
      expect(isProfile('string')).toBe(false);
    });
  });

  describe('safeParseJSON', () => {
    it('returns parsed value when valid and matches guard', () => {
      const result = safeParseJSON('{"name":"Alice"}', isObject);
      expect(result).toEqual({ name: 'Alice' });
    });

    it('returns null for invalid JSON', () => {
      expect(safeParseJSON('{bad json}', isObject)).toBeNull();
    });

    it('returns null when guard fails', () => {
      expect(safeParseJSON('"hello"', isObject)).toBeNull();
    });
  });

  describe('safeGet', () => {
    it('returns property value when guard passes', () => {
      const result = safeGet({ age: 30 }, 'age', isNumber);
      expect(result).toBe(30);
    });

    it('returns undefined when property fails guard', () => {
      const result = safeGet({ age: 'thirty' }, 'age', isNumber);
      expect(result).toBeUndefined();
    });

    it('returns undefined for non-objects', () => {
      expect(safeGet(null, 'key', isString)).toBeUndefined();
    });
  });

  describe('assertDefined', () => {
    it('does not throw for defined values', () => {
      expect(() => assertDefined(0)).not.toThrow();
      expect(() => assertDefined(false)).not.toThrow();
      expect(() => assertDefined('')).not.toThrow();
    });

    it('throws for null with custom name', () => {
      expect(() => assertDefined(null, 'userId')).toThrow('userId');
    });

    it('throws for undefined', () => {
      expect(() => assertDefined(undefined)).toThrow();
    });
  });

  describe('ensureDefined', () => {
    it('returns the value when defined', () => {
      expect(ensureDefined(42)).toBe(42);
      expect(ensureDefined('hello')).toBe('hello');
    });

    it('throws for null', () => {
      expect(() => ensureDefined(null)).toThrow();
    });

    it('throws for undefined with custom name', () => {
      expect(() => ensureDefined(undefined, 'token')).toThrow('token');
    });
  });

  describe('isSupabaseError', () => {
    it('returns true for objects with message property', () => {
      expect(isSupabaseError({ message: 'Duplicate key' })).toBe(true);
      expect(isSupabaseError({ message: 'Error', code: '23505' })).toBe(true);
    });

    it('returns false for missing message', () => {
      expect(isSupabaseError({})).toBe(false);
      expect(isSupabaseError(null)).toBe(false);
    });
  });

  describe('extractSupabaseData', () => {
    it('returns validated data on success', () => {
      const response = { data: { name: 'Alice' }, error: null };
      const result = extractSupabaseData(response, isObject);
      expect(result).toEqual({ name: 'Alice' });
    });

    it('throws when error is present', () => {
      const response = { data: null, error: { message: 'Not found' } };
      expect(() => extractSupabaseData(response, isObject)).toThrow('Not found');
    });

    it('throws when data fails validator', () => {
      const response = { data: 'not-an-object', error: null };
      expect(() => extractSupabaseData(response, isObject)).toThrow();
    });
  });

  describe('extractSupabaseArray', () => {
    it('returns validated array on success', () => {
      const response = { data: [1, 2, 3], error: null };
      const result = extractSupabaseArray(response, isNumber);
      expect(result).toEqual([1, 2, 3]);
    });

    it('throws when error is present', () => {
      const response = { data: null, error: { message: 'Forbidden' } };
      expect(() => extractSupabaseArray(response, isNumber)).toThrow('Forbidden');
    });

    it('throws when item validator fails', () => {
      const response = { data: [1, 'two', 3], error: null };
      expect(() => extractSupabaseArray(response, isNumber)).toThrow();
    });
  });
});
