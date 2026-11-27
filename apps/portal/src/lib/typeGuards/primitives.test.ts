import { describe, expect, it } from 'vitest';
import {
  assertDefined,
  assertUUID,
  ensureDefined,
  isArray,
  isDate,
  isEmail,
  isNumber,
  isObject,
  isUUID,
} from './primitives';

const UUID = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';

describe('primitive guards', () => {
  it('isNumber rejects NaN while accepting zero and negatives', () => {
    expect(isNumber(0)).toBe(true);
    expect(isNumber(-2.5)).toBe(true);
    expect(isNumber(Number.NaN)).toBe(false);
    expect(isNumber('3')).toBe(false);
  });

  it('isDate rejects invalid Date instances', () => {
    expect(isDate(new Date('2026-01-01'))).toBe(true);
    expect(isDate(new Date('not a date'))).toBe(false);
  });

  it('isObject excludes arrays and null', () => {
    expect(isObject({ a: 1 })).toBe(true);
    expect(isObject([1])).toBe(false);
    expect(isObject(null)).toBe(false);
  });

  it('isArray applies an optional item guard to every element', () => {
    expect(isArray([1, 2], (x): x is number => typeof x === 'number')).toBe(true);
    expect(isArray([1, '2'], (x): x is number => typeof x === 'number')).toBe(false);
    expect(isArray('nope')).toBe(false);
  });
});

describe('UUID and email guards', () => {
  it('accepts RFC-4122 v1-5 UUIDs and rejects malformed or non-string values', () => {
    expect(isUUID(UUID)).toBe(true);
    expect(isUUID('f47ac10b-58cc-4372-c567-0e02b2c3d479')).toBe(false); // bad variant nibble
    expect(isUUID(12345)).toBe(false);
  });

  it('isEmail requires a local part, an @ and a dotted domain', () => {
    expect(isEmail('ama@school.edu.gh')).toBe(true);
    expect(isEmail('ama@school')).toBe(false);
    expect(isEmail('ama school@x.com')).toBe(false);
  });
});

describe('assertion helpers', () => {
  it('assertUUID throws a named TypeError for a non-UUID and passes for a valid one', () => {
    expect(() => assertUUID(UUID, 'tenantId')).not.toThrow();
    expect(() => assertUUID('abc', 'tenantId')).toThrow(TypeError);
    expect(() => assertUUID('abc', 'tenantId')).toThrow('Expected tenantId to be a valid UUID');
  });

  it('ensureDefined keeps falsy-but-defined values and throws only for null or undefined', () => {
    expect(ensureDefined(0, 'count')).toBe(0);
    expect(ensureDefined('', 'label')).toBe('');
    expect(() => ensureDefined(null, 'row')).toThrow('Expected row to be defined');
    expect(() => assertDefined(undefined, 'row')).toThrow('Expected row to be defined');
  });
});
