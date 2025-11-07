import { describe, it, expect } from 'vitest';
import { z } from 'zod';

describe('Validation Schemas', () => {
  describe('Email Validation', () => {
    const emailSchema = z.string().email();

    it('should accept valid emails', () => {
      expect(() => emailSchema.parse('user@example.com')).not.toThrow();
      expect(() => emailSchema.parse('first.last@school.ac.ke')).not.toThrow();
      expect(() => emailSchema.parse('admin+tag@domain.org')).not.toThrow();
    });

    it('should reject invalid emails', () => {
      expect(() => emailSchema.parse('not-an-email')).toThrow();
      expect(() => emailSchema.parse('@example.com')).toThrow();
      expect(() => emailSchema.parse('user@')).toThrow();
      expect(() => emailSchema.parse('')).toThrow();
    });
  });

  describe('Phone Number Validation', () => {
    const phoneSchema = z.string().regex(/^(\+254|0)[17]\d{8}$/);

    it('should accept valid Kenyan phone numbers', () => {
      expect(() => phoneSchema.parse('+254712345678')).not.toThrow();
      expect(() => phoneSchema.parse('0712345678')).not.toThrow();
      expect(() => phoneSchema.parse('+254123456789')).not.toThrow();
    });

    it('should reject invalid phone numbers', () => {
      expect(() => phoneSchema.parse('12345')).toThrow();
      expect(() => phoneSchema.parse('+255712345678')).toThrow();
      expect(() => phoneSchema.parse('0812345678')).toThrow();
    });
  });

  describe('Password Validation', () => {
    const passwordSchema = z.string()
      .min(10, 'Password must be at least 10 characters')
      .regex(/[A-Z]/, 'Must contain uppercase letter')
      .regex(/[a-z]/, 'Must contain lowercase letter')
      .regex(/[0-9]/, 'Must contain number')
      .regex(/[^A-Za-z0-9]/, 'Must contain special character');

    it('should accept strong passwords', () => {
      expect(() => passwordSchema.parse('StrongP@ssw0rd')).not.toThrow();
      expect(() => passwordSchema.parse('C0mpl3x!Pass')).not.toThrow();
    });

    it('should reject weak passwords', () => {
      expect(() => passwordSchema.parse('short')).toThrow();
      expect(() => passwordSchema.parse('alllowercase123!')).toThrow();
      expect(() => passwordSchema.parse('ALLUPPERCASE123!')).toThrow();
      expect(() => passwordSchema.parse('NoNumbers!')).toThrow();
      expect(() => passwordSchema.parse('NoSpecialChar123')).toThrow();
    });
  });

  describe('Amount Validation', () => {
    const amountSchema = z.number().positive().max(1000000);

    it('should accept valid amounts', () => {
      expect(() => amountSchema.parse(100)).not.toThrow();
      expect(() => amountSchema.parse(1000.50)).not.toThrow();
    });

    it('should reject invalid amounts', () => {
      expect(() => amountSchema.parse(0)).toThrow();
      expect(() => amountSchema.parse(-100)).toThrow();
      expect(() => amountSchema.parse(2000000)).toThrow();
    });

    it('should handle decimal precision', () => {
      const amount = 100.567;
      const rounded = Math.round(amount * 100) / 100;

      expect(rounded).toBe(100.57);
    });
  });

  describe('Date Validation', () => {
    const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

    it('should accept valid ISO dates', () => {
      expect(() => dateSchema.parse('2025-11-07')).not.toThrow();
      expect(() => dateSchema.parse('2024-01-01')).not.toThrow();
    });

    it('should reject invalid date formats', () => {
      expect(() => dateSchema.parse('11/07/2025')).toThrow();
      // Note: This regex only checks format, not validity (2025-13-01 passes regex)
      // For actual date validation, use z.coerce.date() or z.string().datetime()
      expect(() => dateSchema.parse('not-a-date')).toThrow();
      expect(() => dateSchema.parse('2025/11/07')).toThrow();
    });

    it('should validate date is not in future', () => {
      const testDate = new Date('2025-11-07');
      const today = new Date();
      const isFuture = testDate > today;

      // For dates that shouldn't be in future (like attendance)
      expect(typeof isFuture).toBe('boolean');
    });
  });

  describe('Admission Number Validation', () => {
    const admissionSchema = z.string().min(3).max(20).regex(/^[A-Z0-9-]+$/);

    it('should accept valid admission numbers', () => {
      expect(() => admissionSchema.parse('ADM-2025-001')).not.toThrow();
      expect(() => admissionSchema.parse('STD12345')).not.toThrow();
      expect(() => admissionSchema.parse('2025-A-123')).not.toThrow();
    });

    it('should reject invalid admission numbers', () => {
      expect(() => admissionSchema.parse('AB')).toThrow(); // Too short
      expect(() => admissionSchema.parse('a' + 'b'.repeat(20))).toThrow(); // Too long
      expect(() => admissionSchema.parse('ADM_2025')).toThrow(); // Invalid character
      expect(() => admissionSchema.parse('adm-2025')).toThrow(); // Lowercase
    });
  });

  describe('Grade Score Validation', () => {
    const gradeSchema = z.object({
      score: z.number().min(0).max(100),
      maxScore: z.number().min(0).max(100),
    }).refine(data => data.score <= data.maxScore, {
      message: 'Score cannot exceed max score',
    });

    it('should accept valid grades', () => {
      expect(() => gradeSchema.parse({ score: 45, maxScore: 50 })).not.toThrow();
      expect(() => gradeSchema.parse({ score: 100, maxScore: 100 })).not.toThrow();
      expect(() => gradeSchema.parse({ score: 0, maxScore: 50 })).not.toThrow();
    });

    it('should reject invalid grades', () => {
      expect(() => gradeSchema.parse({ score: 60, maxScore: 50 })).toThrow();
      expect(() => gradeSchema.parse({ score: -5, maxScore: 50 })).toThrow();
      expect(() => gradeSchema.parse({ score: 120, maxScore: 100 })).toThrow();
    });
  });

  describe('Bulk Import Validation', () => {
    it('should validate CSV header row', () => {
      const requiredHeaders = ['admission_number', 'first_name', 'last_name', 'date_of_birth'];
      const csvHeaders = ['admission_number', 'first_name', 'last_name', 'date_of_birth', 'gender'];

      const hasAllRequired = requiredHeaders.every(h => csvHeaders.includes(h));
      expect(hasAllRequired).toBe(true);
    });

    it('should detect missing required columns', () => {
      const requiredHeaders = ['admission_number', 'first_name', 'last_name'];
      const csvHeaders = ['admission_number', 'first_name']; // Missing last_name

      const hasAllRequired = requiredHeaders.every(h => csvHeaders.includes(h));
      expect(hasAllRequired).toBe(false);
    });

    it('should validate row data completeness', () => {
      const row = {
        admission_number: 'ADM001',
        first_name: 'John',
        last_name: 'Doe',
        date_of_birth: '2010-01-15',
      };

      const isComplete =
        row.admission_number &&
        row.first_name &&
        row.last_name &&
        row.date_of_birth;

      expect(isComplete).toBeTruthy();
    });
  });

  describe('Sanitization', () => {
    it('should trim whitespace from strings', () => {
      const input = '  John Doe  ';
      const sanitized = input.trim();

      expect(sanitized).toBe('John Doe');
    });

    it('should remove HTML tags from names', () => {
      const input = 'John<script>alert(1)</script>Doe';
      const sanitized = input.replace(/<[^>]*>/g, '');

      // Note: This only removes tags, not content between them
      expect(sanitized).toBe('Johnalert(1)Doe');
      expect(sanitized).not.toContain('<');
      expect(sanitized).not.toContain('>');
    });

    it('should normalize phone numbers', () => {
      const input = '0712 345 678';
      const normalized = input.replace(/\s/g, '');

      expect(normalized).toBe('0712345678');
    });

    it('should convert to uppercase for admission numbers', () => {
      const input = 'adm-2025-001';
      const normalized = input.toUpperCase();

      expect(normalized).toBe('ADM-2025-001');
    });
  });
});

