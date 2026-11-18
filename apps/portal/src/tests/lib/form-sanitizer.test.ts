/**
 * Tests for form sanitization utilities
 */

import { describe, it, expect, vi } from 'vitest';

vi.mock('@/lib/config', () => ({
  getConfig: () => ({
    security: {
      passwordMinLength: 10,
      passwordRequireUppercase: true,
      passwordRequireLowercase: true,
      passwordRequireNumbers: true,
      passwordRequireSpecialChars: true,
    },
    locale: { phoneRegex: '^(\\+254|0)[17]\\d{8}$' },
    upload: { maxFileSize: 10485760, allowedTypes: ['image/jpeg'] },
    pagination: { defaultPageSize: 20, maxPageSize: 100 },
  }),
}));

import { sanitizeFormData, createSanitizedChangeHandler } from '@/lib/form-sanitizer';

describe('form-sanitizer', () => {
  describe('sanitizeFormData', () => {
    it('normalises string values as plain text without lossy stripping', () => {
      // Feature 79 FR-006: plain text is kept as text (React encodes it on render);
      // only control characters are removed and the value trimmed.
      const result = sanitizeFormData({
        name: '  <script>alert("xss")</script>John\u0000 ',
        age: 25,
      });
      expect(result.name).toBe('<script>alert("xss")</script>John');
      expect(result.age).toBe(25);
    });

    it('does not sanitize password fields', () => {
      const result = sanitizeFormData({
        password: 'My<Strong>P@ss!',
        confirmPassword: 'My<Strong>P@ss!',
      });
      expect(result.password).toBe('My<Strong>P@ss!');
      expect(result.confirmPassword).toBe('My<Strong>P@ss!');
    });

    it('sanitizes filename fields using sanitizeFilename', () => {
      const result = sanitizeFormData({
        filename: 'my file (1).pdf',
        file_name: 'another file.txt',
      });
      expect(result.filename).not.toContain(' ');
      expect(result.file_name).not.toContain(' ');
    });

    it('sanitizes arrays of strings', () => {
      const result = sanitizeFormData({
        tags: ['<b>bold</b>', 'normal', '<script>bad</script>'],
      });
      const tags = result.tags as string[];
      expect(tags[0]).toBe('<b>bold</b>');
      expect(tags[1]).toBe('normal');
      expect(tags[2]).toBe('<script>bad</script>');
    });

    it('preserves non-string array items', () => {
      const result = sanitizeFormData({
        scores: [100, 95, 80],
      });
      expect(result.scores).toEqual([100, 95, 80]);
    });

    it('recursively sanitizes nested objects', () => {
      const result = sanitizeFormData({
        user: {
          name: '<img src=x onerror=alert(1)>John',
          email: 'john@example.com',
        },
      });
      const user = result.user as Record<string, unknown>;
      expect(user.name).toBe('<img src=x onerror=alert(1)>John');
      expect(user.email).toBe('john@example.com');
    });

    it('preserves null values', () => {
      const result = sanitizeFormData({ field: null });
      expect(result.field).toBeNull();
    });

    it('preserves boolean values', () => {
      const result = sanitizeFormData({ active: true, deleted: false });
      expect(result.active).toBe(true);
      expect(result.deleted).toBe(false);
    });

    it('preserves numeric values', () => {
      const result = sanitizeFormData({ amount: 1500.50, count: 0 });
      expect(result.amount).toBe(1500.50);
      expect(result.count).toBe(0);
    });

    it('handles empty object', () => {
      const result = sanitizeFormData({});
      expect(result).toEqual({});
    });
  });

  describe('createSanitizedChangeHandler', () => {
    it('creates a handler that sanitizes input', () => {
      const setter = vi.fn();
      const handler = createSanitizedChangeHandler(setter);

      handler({
        target: {
          value: '<script>bad</script>Good text\u0007 ',
          type: 'text',
          name: 'field',
        },
      } as unknown as React.ChangeEvent<HTMLInputElement>);

      expect(setter).toHaveBeenCalledTimes(1);
      const calledWith = setter.mock.calls[0][0];
      // Per keystroke: control characters removed, never trimmed.
      expect(calledWith).toBe('<script>bad</script>Good text ');
    });

    it('does not sanitize password fields', () => {
      const setter = vi.fn();
      const handler = createSanitizedChangeHandler(setter);

      handler({
        target: {
          value: 'My<P@ss>!',
          type: 'password',
          name: 'password',
        },
      } as unknown as React.ChangeEvent<HTMLInputElement>);

      expect(setter).toHaveBeenCalledWith('My<P@ss>!');
    });

    it('does not sanitize password-named fields', () => {
      const setter = vi.fn();
      const handler = createSanitizedChangeHandler(setter);

      handler({
        target: {
          value: 'My<P@ss>!',
          type: 'text',
          name: 'confirmPassword',
        },
      } as unknown as React.ChangeEvent<HTMLInputElement>);

      expect(setter).toHaveBeenCalledWith('My<P@ss>!');
    });

    it('skips sanitization when sanitize=false', () => {
      const setter = vi.fn();
      const handler = createSanitizedChangeHandler(setter, false);

      handler({
        target: {
          value: '<b>raw</b>',
          type: 'text',
          name: 'field',
        },
      } as unknown as React.ChangeEvent<HTMLInputElement>);

      expect(setter).toHaveBeenCalledWith('<b>raw</b>');
    });
  });
});
