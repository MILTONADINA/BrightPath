import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import {
  formatValidationErrors,
  validateWithErrors,
  validateRequest,
  // re-exports from sub-modules
  studentSchema,
  staffSchema,
  gradeEntrySchema,
  messageSchema,
  invoiceSchema,
  attendanceSessionSchema,
} from '@/lib/validations/index';

describe('formatValidationErrors()', () => {
  it('is a function that accepts a ZodError-like argument', () => {
    expect(typeof formatValidationErrors).toBe('function');
  });

  it('accepts a ZodError with issues array', () => {
    const schema = z.object({ name: z.string().min(1) });
    let caughtError: unknown;
    try {
      schema.parse({ name: '' });
    } catch (e) {
      caughtError = e;
    }
    const result = formatValidationErrors(caughtError as z.ZodError);
    expect(result).toEqual({ name: 'Too small: expected string to have >=1 characters' });
  });

  it('returns an empty object for an error with no issues', () => {
    const result = formatValidationErrors(new z.ZodError([]));
    expect(result).toEqual({});
  });

  it('flattens nested paths with dot notation from actual schema issues', () => {
    const parsed = z.object({
      address: z.object({ city: z.string().min(1, 'Required') }),
      name: z.string().min(2, 'Too short'),
    }).safeParse({ address: { city: '' }, name: '' });
    expect(parsed.success).toBe(false);
    if (parsed.success) throw new Error('Invalid fixture unexpectedly passed');
    const result = formatValidationErrors(parsed.error);
    expect(result['address.city']).toBe('Required');
    expect(result['name']).toBe('Too short');
  });
});

describe('validateWithErrors()', () => {
  const schema = z.object({ name: z.string().min(1), age: z.number() });

  it('returns success: true with data when valid', () => {
    const result = validateWithErrors(schema, { name: 'Alice', age: 30 });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ name: 'Alice', age: 30 });
    }
  });

  it('returns both field errors for invalid input without throwing', () => {
    const result = validateWithErrors(schema, { name: '', age: 'not-a-number' });
    expect(result).toEqual({ success: false, errors: {
      name: expect.stringContaining('>=1'),
      age: expect.stringContaining('expected number'),
    } });
  });

  it('returns _general error for non-Zod errors', () => {
    const badSchema = {
      parse: () => { throw new Error('Unexpected failure'); },
    };
    const result = validateWithErrors(badSchema, {});
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors._general).toBe('Validation failed');
    }
  });
});

describe('validateRequest()', () => {
  const schema = z.object({ token: z.string().uuid() });

  it('returns valid: true with parsed data', () => {
    const result = validateRequest(schema, {
      token: '550e8400-e29b-41d4-a716-446655440000',
    });
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.data.token).toBe('550e8400-e29b-41d4-a716-446655440000');
    }
  });

  it('returns the field and validation issue for invalid input', () => {
    expect(validateRequest(schema, { token: 'bad-uuid' })).toEqual({
      valid: false, error: 'token: Invalid UUID',
    });
  });

  it('returns valid: false with generic message for non-Zod errors', () => {
    const badSchema = {
      parse: () => { throw new Error('Something went wrong'); },
    };
    const result = validateRequest(badSchema, {});
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.error).toBe('Invalid request data');
    }
  });

  it('returns a nested field path for invalid data without throwing', () => {
    const nested = z.object({ user: z.object({ id: z.string().uuid() }) });
    expect(validateRequest(nested, { user: { id: 'bad' } })).toEqual({
      valid: false, error: 'user.id: Invalid UUID',
    });
  });

  it('returns a safe failure when a validator throws an empty issue collection', () => {
    expect(validateRequest({ parse: () => { throw new z.ZodError([]); } }, {})).toEqual({
      valid: false, error: 'Invalid request data',
    });
  });
});

describe('Re-exported sub-module schemas', () => {
  it('studentSchema is exported and is a Zod schema', () => {
    expect(typeof studentSchema.parse).toBe('function');
  });

  it('staffSchema is exported and is a Zod schema', () => {
    expect(typeof staffSchema.parse).toBe('function');
  });

  it('gradeEntrySchema is exported and is a Zod schema', () => {
    expect(typeof gradeEntrySchema.parse).toBe('function');
  });

  it('messageSchema is exported and is a Zod schema', () => {
    expect(typeof messageSchema.parse).toBe('function');
  });

  it('invoiceSchema is exported and is a Zod schema', () => {
    expect(typeof invoiceSchema.parse).toBe('function');
  });

  it('attendanceSessionSchema is exported and is a Zod schema', () => {
    expect(typeof attendanceSessionSchema.parse).toBe('function');
  });
});
