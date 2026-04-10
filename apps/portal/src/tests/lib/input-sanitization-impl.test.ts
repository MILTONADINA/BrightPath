/**
 * Tests for lib/input-sanitization-impl.ts
 *
 * Tests sanitizeObject — the module depends on sanitizeHtml from
 * input-validation which is mocked so we can test sanitizeObject in isolation.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ---------- mocks ----------

vi.mock('@/lib/input-validation', () => ({
  sanitizeHtml: vi.fn((input: string) => {
    // Minimal strip of < > and javascript: for testability
    return input
      .replace(/[<>]/g, '')
      .replace(/javascript:/gi, '')
      .replace(/on\w+=/gi, '');
  }),
}));

import { sanitizeObject } from '@/lib/input-sanitization-impl';
import { sanitizeHtml } from '@/lib/input-validation';

describe('lib/input-sanitization-impl.ts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ===== sanitizeObject — basic string fields =====
  describe('sanitizeObject — string fields', () => {
    it('sanitizes plain string values', () => {
      const input = { name: 'Alice<script>alert(1)</script>' };
      const result = sanitizeObject(input);
      expect(sanitizeHtml).toHaveBeenCalledWith('Alice<script>alert(1)</script>');
      expect(result.name).not.toContain('<');
    });

    it('sanitizes multiple string fields', () => {
      const input = { first: 'Alice', last: 'Kamau', bio: '<b>bold</b>' };
      sanitizeObject(input);
      expect(sanitizeHtml).toHaveBeenCalledTimes(3);
    });

    it('does NOT sanitize password fields', () => {
      const input = { password: 'Abc<123>!' };
      const result = sanitizeObject(input);
      expect(result.password).toBe('Abc<123>!');
      expect(sanitizeHtml).not.toHaveBeenCalled();
    });

    it('does NOT sanitize fields with "password" in name (case-insensitive)', () => {
      const input = { currentPassword: 'pass<>1', newPassword: 'new<>pass' };
      const result = sanitizeObject(input);
      expect(result.currentPassword).toBe('pass<>1');
      expect(result.newPassword).toBe('new<>pass');
    });

    it('does NOT sanitize _csrfToken field', () => {
      const input = { _csrfToken: 'abc<>token' };
      const result = sanitizeObject(input);
      expect(result._csrfToken).toBe('abc<>token');
    });

    it('passes through non-string primitives unchanged', () => {
      const input = { count: 42, active: true, score: 9.5, missing: null };
      const result = sanitizeObject(input);
      expect(result.count).toBe(42);
      expect(result.active).toBe(true);
      expect(result.score).toBe(9.5);
      expect(result.missing).toBeNull();
    });

    it('passes through undefined values unchanged', () => {
      const input = { optional: undefined } as Record<string, unknown>;
      const result = sanitizeObject(input);
      expect(result.optional).toBeUndefined();
    });
  });

  // ===== sanitizeObject — array values =====
  describe('sanitizeObject — array values', () => {
    it('sanitizes string elements in arrays', () => {
      const input = { tags: ['<b>math</b>', 'science', '<i>art</i>'] };
      const result = sanitizeObject(input);
      const tags = result.tags as string[];
      expect(tags[0]).not.toContain('<');
      expect(tags[2]).not.toContain('<');
    });

    it('keeps non-string array elements unchanged', () => {
      const input = { scores: [90, 85, 100] };
      const result = sanitizeObject(input);
      expect(result.scores).toEqual([90, 85, 100]);
    });

    it('handles empty arrays', () => {
      const input = { items: [] };
      const result = sanitizeObject(input);
      expect(result.items).toEqual([]);
    });

    it('handles mixed-type arrays', () => {
      const input = { mixed: ['<script>', 42, true, null] };
      const result = sanitizeObject(input);
      const arr = result.mixed as unknown[];
      expect(arr[1]).toBe(42);
      expect(arr[2]).toBe(true);
      expect(arr[3]).toBeNull();
    });
  });

  // ===== sanitizeObject — nested objects =====
  describe('sanitizeObject — nested objects', () => {
    it('recursively sanitizes nested string values', () => {
      const input = {
        user: {
          name: '<script>xss</script>',
          email: 'user@test.com',
        },
      };
      const result = sanitizeObject(input) as { user: Record<string, unknown> };
      expect(result.user.name).not.toContain('<');
    });

    it('does not mutate the original object', () => {
      const input = { name: '<b>Bob</b>' };
      const original = { ...input };
      sanitizeObject(input);
      expect(input).toEqual(original);
    });

    it('handles deeply nested objects', () => {
      const input = {
        level1: {
          level2: {
            value: '<script>deep</script>',
          },
        },
      };
      const result = sanitizeObject(input) as {
        level1: { level2: { value: string } };
      };
      expect(result.level1.level2.value).not.toContain('<');
    });

    it('handles null nested objects gracefully (passes through)', () => {
      const input = { meta: null };
      const result = sanitizeObject(input);
      expect(result.meta).toBeNull();
    });
  });

  // ===== XSS payloads =====
  describe('XSS payload sanitization', () => {
    it('removes angle brackets from XSS payloads', () => {
      const input = { comment: '<img src=x onerror=alert(1)>' };
      const result = sanitizeObject(input);
      expect(result.comment as string).not.toContain('<');
      expect(result.comment as string).not.toContain('>');
    });

    it('removes javascript: from href-style attacks', () => {
      const input = { link: 'javascript:alert(1)' };
      const result = sanitizeObject(input);
      expect(result.link as string).not.toContain('javascript:');
    });

    it('removes event handler attributes (onXxx=)', () => {
      const input = { attr: 'onclick=malicious()' };
      const result = sanitizeObject(input);
      expect(result.attr as string).not.toContain('onclick=');
    });
  });

  // ===== Edge cases =====
  describe('edge cases', () => {
    it('handles empty object', () => {
      const result = sanitizeObject({});
      expect(result).toEqual({});
    });

    it('handles object with all password-like fields', () => {
      const input = { password: 'p1', passwordConfirm: 'p2', _csrfToken: 'tok' };
      const result = sanitizeObject(input);
      expect(result.password).toBe('p1');
      expect(result.passwordConfirm).toBe('p2');
      expect(result._csrfToken).toBe('tok');
      expect(sanitizeHtml).not.toHaveBeenCalled();
    });

    it('returns a new object (not a reference to input)', () => {
      const input = { name: 'Test' };
      const result = sanitizeObject(input);
      expect(result).not.toBe(input);
    });
  });
});
