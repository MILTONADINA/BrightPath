/**
 * Tests for input validation utilities
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock getConfig to provide controlled values
vi.mock('@/lib/config', () => ({
  getConfig: () => ({
    security: {
      passwordMinLength: 10,
      passwordRequireUppercase: true,
      passwordRequireLowercase: true,
      passwordRequireNumbers: true,
      passwordRequireSpecialChars: true,
    },
    locale: {
      phoneRegex: '^(\\+254|0)[17]\\d{8}$',
    },
    upload: {
      maxFileSize: 10 * 1024 * 1024,
      allowedTypes: ['image/jpeg', 'image/png', 'application/pdf'],
    },
    pagination: {
      defaultPageSize: 20,
      maxPageSize: 100,
    },
  }),
}));

import {
  emailSchema,
  getPasswordSchema,
  getPhoneSchema,
  currencyAmountSchema,
  futureDateSchema,
  pastDateSchema,
  getFileSchema,
  getPaginationSchema,
  uuidSchema,
  nameSchema,
  textAreaSchema,
  invoiceNumberSchema,
  admissionNumberSchema,
  scoreSchema,
  sanitizeHtml,
  sanitizeFilename,
  sanitizeSqlLike,
} from '@/lib/input-validation';

describe('input-validation', () => {
  describe('emailSchema', () => {
    it('accepts valid emails', () => {
      expect(emailSchema.safeParse('user@example.com').success).toBe(true);
      expect(emailSchema.safeParse('  user@example.com  ').success).toBe(true); // trims
    });

    it('rejects invalid emails', () => {
      expect(emailSchema.safeParse('not-an-email').success).toBe(false);
      expect(emailSchema.safeParse('').success).toBe(false);
    });

    it('rejects emails longer than 255 chars', () => {
      const longEmail = 'a'.repeat(250) + '@b.com';
      expect(emailSchema.safeParse(longEmail).success).toBe(false);
    });
  });

  describe('getPasswordSchema', () => {
    it('rejects passwords shorter than configured minimum', () => {
      const schema = getPasswordSchema();
      expect(schema.safeParse('Short1!').success).toBe(false);
    });

    it('accepts valid passwords meeting all requirements', () => {
      const schema = getPasswordSchema();
      expect(schema.safeParse('StrongP@ss12').success).toBe(true);
    });

    it('rejects passwords without uppercase', () => {
      const schema = getPasswordSchema();
      expect(schema.safeParse('nouppercase1!x').success).toBe(false);
    });

    it('rejects passwords without lowercase', () => {
      const schema = getPasswordSchema();
      expect(schema.safeParse('NOLOWERCASE1!X').success).toBe(false);
    });

    it('rejects passwords without numbers', () => {
      const schema = getPasswordSchema();
      expect(schema.safeParse('NoNumbersHere!x').success).toBe(false);
    });

    it('rejects passwords without special chars', () => {
      const schema = getPasswordSchema();
      expect(schema.safeParse('NoSpecials123x').success).toBe(false);
    });
  });

  describe('getPhoneSchema', () => {
    it('accepts valid Kenyan phone numbers', () => {
      const schema = getPhoneSchema();
      expect(schema.safeParse('+254712345678').success).toBe(true);
      expect(schema.safeParse('0712345678').success).toBe(true);
    });

    it('rejects invalid phone numbers', () => {
      const schema = getPhoneSchema();
      expect(schema.safeParse('123').success).toBe(false);
      expect(schema.safeParse('not-a-phone').success).toBe(false);
    });
  });

  describe('currencyAmountSchema', () => {
    it('accepts positive amounts', () => {
      expect(currencyAmountSchema.safeParse(100).success).toBe(true);
      expect(currencyAmountSchema.safeParse(0.01).success).toBe(true);
      expect(currencyAmountSchema.safeParse(99999.99).success).toBe(true);
    });

    it('rejects zero and negative', () => {
      expect(currencyAmountSchema.safeParse(0).success).toBe(false);
      expect(currencyAmountSchema.safeParse(-100).success).toBe(false);
    });

    it('rejects more than 2 decimal places', () => {
      expect(currencyAmountSchema.safeParse(10.001).success).toBe(false);
    });

    it('rejects non-finite numbers', () => {
      expect(currencyAmountSchema.safeParse(Infinity).success).toBe(false);
    });
  });

  describe('futureDateSchema', () => {
    it('accepts future dates', () => {
      const future = new Date(Date.now() + 86400000);
      expect(futureDateSchema.safeParse(future).success).toBe(true);
    });

    it('rejects past dates', () => {
      const past = new Date(Date.now() - 86400000);
      expect(futureDateSchema.safeParse(past).success).toBe(false);
    });
  });

  describe('pastDateSchema', () => {
    it('accepts past dates', () => {
      const past = new Date(Date.now() - 86400000);
      expect(pastDateSchema.safeParse(past).success).toBe(true);
    });

    it('rejects future dates', () => {
      const future = new Date(Date.now() + 86400000);
      expect(pastDateSchema.safeParse(future).success).toBe(false);
    });
  });

  describe('getFileSchema', () => {
    it('accepts valid file objects', () => {
      const schema = getFileSchema();
      expect(schema.safeParse({ name: 'test.pdf', size: 1024, type: 'application/pdf' }).success).toBe(true);
    });

    it('rejects files exceeding max size', () => {
      const schema = getFileSchema();
      expect(schema.safeParse({ name: 'big.pdf', size: 20 * 1024 * 1024, type: 'application/pdf' }).success).toBe(false);
    });

    it('rejects disallowed file types', () => {
      const schema = getFileSchema();
      expect(schema.safeParse({ name: 'script.exe', size: 1024, type: 'application/x-executable' }).success).toBe(false);
    });

    it('rejects empty filename', () => {
      const schema = getFileSchema();
      expect(schema.safeParse({ name: '', size: 1024, type: 'image/jpeg' }).success).toBe(false);
    });
  });

  describe('getPaginationSchema', () => {
    it('accepts valid pagination params', () => {
      const schema = getPaginationSchema();
      expect(schema.safeParse({ page: 1, pageSize: 20 }).success).toBe(true);
    });

    it('rejects page size exceeding max', () => {
      const schema = getPaginationSchema();
      expect(schema.safeParse({ page: 1, pageSize: 200 }).success).toBe(false);
    });

    it('rejects negative page numbers', () => {
      const schema = getPaginationSchema();
      expect(schema.safeParse({ page: -1, pageSize: 20 }).success).toBe(false);
    });

    it('provides defaults', () => {
      const schema = getPaginationSchema();
      const result = schema.parse({});
      expect(result.page).toBe(1);
      expect(result.pageSize).toBe(20);
    });
  });

  describe('uuidSchema', () => {
    it('accepts valid UUIDs', () => {
      expect(uuidSchema.safeParse('550e8400-e29b-41d4-a716-446655440000').success).toBe(true);
    });

    it('rejects invalid UUIDs', () => {
      expect(uuidSchema.safeParse('not-a-uuid').success).toBe(false);
      expect(uuidSchema.safeParse('').success).toBe(false);
    });
  });

  describe('nameSchema', () => {
    it('accepts valid names', () => {
      expect(nameSchema.safeParse('John').success).toBe(true);
      expect(nameSchema.safeParse("O'Brien").success).toBe(true);
      expect(nameSchema.safeParse('Mary-Jane Smith').success).toBe(true);
    });

    it('rejects empty names', () => {
      expect(nameSchema.safeParse('').success).toBe(false);
    });

    it('rejects names with numbers or special chars', () => {
      expect(nameSchema.safeParse('John123').success).toBe(false);
      expect(nameSchema.safeParse('Name@#').success).toBe(false);
    });

    it('rejects names longer than 100 chars', () => {
      expect(nameSchema.safeParse('A'.repeat(101)).success).toBe(false);
    });
  });

  describe('textAreaSchema', () => {
    it('accepts valid text', () => {
      expect(textAreaSchema.safeParse('Hello world').success).toBe(true);
    });

    it('rejects text longer than 2000 chars', () => {
      expect(textAreaSchema.safeParse('X'.repeat(2001)).success).toBe(false);
    });
  });

  describe('invoiceNumberSchema', () => {
    it('accepts valid invoice numbers', () => {
      expect(invoiceNumberSchema.safeParse('INV-20240001').success).toBe(true);
      expect(invoiceNumberSchema.safeParse('FEE-123456').success).toBe(true);
    });

    it('rejects invalid formats', () => {
      expect(invoiceNumberSchema.safeParse('inv-123').success).toBe(false);
      expect(invoiceNumberSchema.safeParse('12345').success).toBe(false);
    });
  });

  describe('admissionNumberSchema', () => {
    it('accepts valid admission numbers', () => {
      expect(admissionNumberSchema.safeParse('ADM-001').success).toBe(true);
      expect(admissionNumberSchema.safeParse('2024/001').success).toBe(true);
    });

    it('rejects lowercase', () => {
      expect(admissionNumberSchema.safeParse('adm-001').success).toBe(false);
    });

    it('rejects too short', () => {
      expect(admissionNumberSchema.safeParse('AB').success).toBe(false);
    });
  });

  describe('scoreSchema', () => {
    it('accepts valid scores', () => {
      expect(scoreSchema.safeParse(0).success).toBe(true);
      expect(scoreSchema.safeParse(50).success).toBe(true);
      expect(scoreSchema.safeParse(100).success).toBe(true);
    });

    it('rejects negative scores', () => {
      expect(scoreSchema.safeParse(-1).success).toBe(false);
    });

    it('rejects scores over 100', () => {
      expect(scoreSchema.safeParse(101).success).toBe(false);
    });

    it('rejects non-finite', () => {
      expect(scoreSchema.safeParse(Infinity).success).toBe(false);
    });
  });

  describe('sanitizeHtml', () => {
    // Feature 79 FR-006/FR-007: a single regex strip is not a substitute for
    // context encoding; plain text is kept and React encodes it on render.
    it('keeps markup-looking text verbatim for React to encode', () => {
      expect(sanitizeHtml('<script>alert("xss")</script>')).toBe('<script>alert("xss")</script>');
      expect(sanitizeHtml('javascript:alert(1)')).toBe('javascript:alert(1)');
      expect(sanitizeHtml('onerror=alert(1)')).toBe('onerror=alert(1)');
    });

    it('removes control characters and trims', () => {
      expect(sanitizeHtml('  a\u0000b\u202ec  ')).toBe('abc');
    });

    it('preserves normal text', () => {
      expect(sanitizeHtml('Hello World')).toBe('Hello World');
    });
  });

  describe('sanitizeFilename', () => {
    it('replaces special chars with underscores', () => {
      expect(sanitizeFilename('my file (1).pdf')).toBe('my_file_1_.pdf');
    });

    it('collapses multiple underscores', () => {
      expect(sanitizeFilename('a___b')).toBe('a_b');
    });

    it('removes leading and trailing underscores', () => {
      expect(sanitizeFilename('_test_')).toBe('test');
    });

    it('preserves valid filenames', () => {
      expect(sanitizeFilename('report-2026.pdf')).toBe('report-2026.pdf');
    });
  });

  describe('sanitizeSqlLike', () => {
    it('escapes SQL LIKE wildcards', () => {
      expect(sanitizeSqlLike('test%')).toBe('test\\%');
      expect(sanitizeSqlLike('test_name')).toBe('test\\_name');
    });

    it('escapes backslashes', () => {
      expect(sanitizeSqlLike('test\\value')).toBe('test\\\\value');
    });

    it('preserves normal text', () => {
      expect(sanitizeSqlLike('normal text')).toBe('normal text');
    });
  });
});
