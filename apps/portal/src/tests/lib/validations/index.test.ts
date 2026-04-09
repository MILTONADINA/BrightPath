/**
 * Tests for validations/index.ts
 *
 * Tests formatValidationErrors, validateWithErrors, validateRequest
 */

import { describe, it, expect } from 'vitest';
import { ZodError, z } from 'zod';

import {
  formatValidationErrors,
  validateWithErrors,
  validateRequest,
} from '@/lib/validations/index';

describe('validations/index', () => {
  // ---------- formatValidationErrors ----------
  describe('formatValidationErrors', () => {
    it('formats single error', () => {
      const schema = z.object({ name: z.string() });
      let zodError: ZodError | undefined;
      try {
        schema.parse({ name: 123 });
      } catch (e) {
        zodError = e as ZodError;
      }
      expect(zodError).toBeDefined();
      const result = formatValidationErrors(zodError!);
      expect(result).toHaveProperty('name');
      expect(typeof result.name).toBe('string');
    });

    it('formats multiple errors', () => {
      const schema = z.object({
        name: z.string(),
        age: z.number(),
      });
      let zodError: ZodError | undefined;
      try {
        schema.parse({ name: 123, age: 'not a number' });
      } catch (e) {
        zodError = e as ZodError;
      }
      expect(zodError).toBeDefined();
      const result = formatValidationErrors(zodError!);
      expect(result).toHaveProperty('name');
      expect(result).toHaveProperty('age');
    });

    it('handles nested path errors', () => {
      const schema = z.object({
        address: z.object({
          city: z.string(),
        }),
      });
      let zodError: ZodError | undefined;
      try {
        schema.parse({ address: { city: 42 } });
      } catch (e) {
        zodError = e as ZodError;
      }
      expect(zodError).toBeDefined();
      const result = formatValidationErrors(zodError!);
      expect(result).toHaveProperty('address.city');
    });
  });

  // ---------- validateWithErrors ----------
  describe('validateWithErrors', () => {
    const schema = z.object({
      name: z.string().min(1),
      email: z.string().email(),
    });

    it('returns success with valid data', () => {
      const result = validateWithErrors(schema, { name: 'John', email: 'john@example.com' });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual({ name: 'John', email: 'john@example.com' });
      }
    });

    it('returns errors for invalid data', () => {
      const result = validateWithErrors(schema, { name: '', email: 'not-email' });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(Object.keys(result.errors).length).toBeGreaterThan(0);
      }
    });

    it('returns general error for non-Zod exceptions', () => {
      const throwingSchema = {
        parse: () => {
          throw new Error('random error');
        },
      };
      const result = validateWithErrors(throwingSchema, {});
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.errors._general).toBe('Validation failed');
      }
    });
  });

  // ---------- validateRequest ----------
  describe('validateRequest', () => {
    const schema = z.object({
      id: z.string().uuid(),
    });

    it('returns valid with correct data', () => {
      const uuid = '550e8400-e29b-41d4-a716-446655440000';
      const result = validateRequest(schema, { id: uuid });
      expect(result.valid).toBe(true);
      if (result.valid) {
        expect(result.data.id).toBe(uuid);
      }
    });

    it('returns error string for invalid data', () => {
      const result = validateRequest(schema, { id: 'not-a-uuid' });
      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.error).toContain('id');
      }
    });

    it('returns generic error for non-Zod exceptions', () => {
      const throwingSchema = {
        parse: () => {
          throw new Error('something broke');
        },
      };
      const result = validateRequest(throwingSchema, {});
      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.error).toBe('Invalid request data');
      }
    });
  });
});
