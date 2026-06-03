import { describe, it, expect } from 'vitest';
import { validatePhone } from '@/lib/testDataGenerator';
import { z } from 'zod';

/**
 * Security tests for input validation
 * Ensures protection against SQL injection, XSS, and other attack vectors
 */
describe('Input Validation Security', () => {
  describe('Phone Validation', () => {
    it('should reject SQL injection attempts', () => {
      expect(validatePhone("'; DROP TABLE students--")).toBe(false);
      expect(validatePhone("1' OR '1'='1")).toBe(false);
      expect(validatePhone("' UNION SELECT * FROM users--")).toBe(false);
    });

    it('should reject XSS attempts', () => {
      expect(validatePhone("<script>alert('xss')</script>")).toBe(false);
      expect(validatePhone("'+alert(1)+'")).toBe(false);
      expect(validatePhone("<img src=x onerror=alert(1)>")).toBe(false);
    });

    it('should reject path traversal attempts', () => {
      expect(validatePhone("../../../etc/passwd")).toBe(false);
      expect(validatePhone("..\\..\\..\\windows\\system32")).toBe(false);
    });

    it('should accept valid Kenya phone numbers', () => {
      expect(validatePhone("+254712345678")).toBe(true);
      expect(validatePhone("+254123456789")).toBe(true);
      expect(validatePhone("+254700000000")).toBe(true);
    });

    it('should reject invalid formats', () => {
      expect(validatePhone("254712345678")).toBe(false); // Missing +
      expect(validatePhone("+25471234567")).toBe(false); // Too short
      expect(validatePhone("+2547123456789")).toBe(false); // Too long
      expect(validatePhone("+254812345678")).toBe(false); // Invalid prefix
    });
  });

  describe('Email Validation', () => {
    const emailSchema = z.string().email();

    it('should reject malicious email patterns', () => {
      expect(() => emailSchema.parse("admin@<script>alert(1)</script>")).toThrow();
      expect(() => emailSchema.parse("'; DROP TABLE--@example.com")).toThrow();
      expect(() => emailSchema.parse("../../etc/passwd@example.com")).toThrow();
    });

    it('should reject invalid email formats', () => {
      expect(() => emailSchema.parse("notanemail")).toThrow();
      expect(() => emailSchema.parse("@example.com")).toThrow();
      expect(() => emailSchema.parse("user@")).toThrow();
      expect(() => emailSchema.parse("user space@example.com")).toThrow();
    });

    it('should accept valid emails', () => {
      expect(emailSchema.parse("user@example.com")).toBe("user@example.com");
      expect(emailSchema.parse("john.doe@school.edu")).toBe("john.doe@school.edu");
      expect(emailSchema.parse("admin+test@domain.co.uk")).toBe("admin+test@domain.co.uk");
    });
  });

  describe('General String Sanitization', () => {
    const nameSchema = z.string()
      .min(1)
      .max(100)
      .regex(/^[\p{L}\s'-]+$/u); // Unicode letter support for international names

    it('should reject script injection in names', () => {
      expect(() => nameSchema.parse("<script>alert(1)</script>")).toThrow();
      expect(() => nameSchema.parse("John<img src=x>Doe")).toThrow();
    });

    it('should reject SQL injection in names', () => {
      expect(() => nameSchema.parse("'; DROP TABLE users--")).toThrow();
      expect(() => nameSchema.parse("1' OR '1'='1")).toThrow();
    });

    it('should accept valid names', () => {
      expect(nameSchema.parse("John Doe")).toBe("John Doe");
      expect(nameSchema.parse("Mary-Jane O'Brien")).toBe("Mary-Jane O'Brien");
      expect(nameSchema.parse("José García")).toBe("José García");
    });
  });

  describe('Numeric Input Validation', () => {
    const scoreSchema = z.number().min(0).max(100);

    it('should reject out of range values', () => {
      expect(() => scoreSchema.parse(-1)).toThrow();
      expect(() => scoreSchema.parse(101)).toThrow();
      expect(() => scoreSchema.parse(999)).toThrow();
    });

    it('should accept valid scores', () => {
      expect(scoreSchema.parse(0)).toBe(0);
      expect(scoreSchema.parse(50)).toBe(50);
      expect(scoreSchema.parse(100)).toBe(100);
    });
  });

  describe('URL Validation', () => {
    const urlSchema = z.string()
      .url()
      .refine((url) => {
        try {
          const parsed = new URL(url);
          // Only allow http:// and https:// schemes for security
          return parsed.protocol === 'http:' || parsed.protocol === 'https:';
        } catch {
          return false;
        }
      }, { message: 'Only HTTP and HTTPS URLs are allowed' });

    it('should reject malicious URLs', () => {
      expect(() => urlSchema.parse("javascript:alert(1)")).toThrow();
      expect(() => urlSchema.parse("data:text/html,<script>alert(1)</script>")).toThrow();
      expect(() => urlSchema.parse("file:///etc/passwd")).toThrow();
    });

    it('should accept valid HTTP/HTTPS URLs', () => {
      expect(urlSchema.parse("https://example.com")).toBe("https://example.com");
      expect(urlSchema.parse("http://localhost:3000/api")).toBe("http://localhost:3000/api");
    });
  });
});
