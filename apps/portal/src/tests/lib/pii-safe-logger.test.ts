/**
 * Tests for PII-safe logging utilities
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: {
    log: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
  },
}));

import {
  redactPII,
  redactPIIFromText,
  sanitizeErrorMessage,
  safeLogger,
} from '@/lib/pii-safe-logger';
import { prodConsole } from '@/lib/production-logger';

const mockProdConsole = vi.mocked(prodConsole);

describe('redactPII', () => {
  it('redacts email fields', () => {
    const result = redactPII({ email: 'parent@school.edu', name: 'John' });
    expect(result.email).toBe('[REDACTED]');
    expect(result.name).toBe('John');
  });

  it('redacts phone fields', () => {
    const result = redactPII({ phone: '+254700000001', school: 'BrightPath' });
    expect(result.phone).toBe('[REDACTED]');
    expect(result.school).toBe('BrightPath');
  });

  it('redacts password fields', () => {
    const result = redactPII({ password: 'secret123', userId: 'u-001' });
    expect(result.password).toBe('[REDACTED]');
    expect(result.userId).toBe('u-001');
  });

  it('redacts date_of_birth fields', () => {
    const result = redactPII({ date_of_birth: '1990-01-01', grade: 'A' });
    expect(result.date_of_birth).toBe('[REDACTED]');
  });

  it('redacts national_id fields', () => {
    const result = redactPII({ national_id: '12345678', country: 'KE' });
    expect(result.national_id).toBe('[REDACTED]');
  });

  it('redacts address fields', () => {
    const result = redactPII({ address: '123 Main St', role: 'teacher' });
    expect(result.address).toBe('[REDACTED]');
  });

  it('redacts medical_info fields', () => {
    const result = redactPII({ medical_info: 'Diabetic', studentId: 'stu-001' });
    expect(result.medical_info).toBe('[REDACTED]');
  });

  it('redacts guardian_email fields', () => {
    const result = redactPII({ guardian_email: 'guardian@example.com' });
    expect(result.guardian_email).toBe('[REDACTED]');
  });

  it('redacts guardian_phone fields', () => {
    const result = redactPII({ guardian_phone: '+256700000001' });
    expect(result.guardian_phone).toBe('[REDACTED]');
  });

  it('recursively redacts nested objects', () => {
    const obj = {
      student: {
        name: 'Alice',
        email: 'alice@school.edu',
      },
      term: 'Term 1',
    };
    const result = redactPII(obj);
    expect((result.student as Record<string, unknown>).email).toBe('[REDACTED]');
    expect((result.student as Record<string, unknown>).name).toBe('Alice');
    expect(result.term).toBe('Term 1');
  });

  it('redacts PII within arrays of objects', () => {
    const obj = {
      students: [
        { name: 'Bob', email: 'bob@school.edu' },
        { name: 'Carol', email: 'carol@school.edu' },
      ],
    };
    const result = redactPII(obj);
    const students = result.students as Array<Record<string, unknown>>;
    expect(students[0].email).toBe('[REDACTED]');
    expect(students[1].email).toBe('[REDACTED]');
    expect(students[0].name).toBe('Bob');
  });

  it('does not modify non-PII fields', () => {
    const obj = { id: 'abc-123', role: 'teacher', score: 95 };
    const result = redactPII(obj);
    expect(result.id).toBe('abc-123');
    expect(result.role).toBe('teacher');
    expect(result.score).toBe(95);
  });

  it('handles empty string values (does not redact)', () => {
    const result = redactPII({ email: '', name: 'John' });
    // Empty strings are not redacted (nothing to redact)
    expect(result.email).toBe('');
  });

  it('returns non-object values unchanged', () => {
    const input = 'not an object' as unknown as Record<string, unknown>;
    expect(redactPII(input)).toBe('not an object');
  });

  it('handles null input', () => {
    const input = null as unknown as Record<string, unknown>;
    expect(redactPII(input)).toBeNull();
  });
});

describe('redactPIIFromText', () => {
  it('redacts email addresses from text', () => {
    const result = redactPIIFromText('Contact us at support@school.edu for help');
    expect(result).not.toContain('support@school.edu');
    expect(result).toContain('[EMAIL]');
  });

  it('redacts phone numbers from text', () => {
    const result = redactPIIFromText('Call 555-123-4567 for assistance');
    expect(result).not.toContain('555-123-4567');
    expect(result).toContain('[PHONE]');
  });

  it('redacts multiple emails in the same string', () => {
    const result = redactPIIFromText('From: a@b.com, To: c@d.org');
    expect(result).not.toContain('a@b.com');
    expect(result).not.toContain('c@d.org');
    const emailMatches = result.match(/\[EMAIL\]/g);
    expect(emailMatches?.length).toBeGreaterThanOrEqual(2);
  });

  it('leaves non-PII text unchanged', () => {
    const text = 'Student scored 95% in Mathematics';
    expect(redactPIIFromText(text)).toBe(text);
  });

  it('handles empty string', () => {
    expect(redactPIIFromText('')).toBe('');
  });

  it('returns non-string input unchanged', () => {
    const input = 42 as unknown as string;
    expect(redactPIIFromText(input)).toBe(42);
  });
});

describe('sanitizeErrorMessage', () => {
  it('returns "Unknown error" for falsy input', () => {
    expect(sanitizeErrorMessage(null)).toBe('Unknown error');
    expect(sanitizeErrorMessage(undefined)).toBe('Unknown error');
  });

  it('extracts message from Error objects', () => {
    const error = new Error('Connection failed');
    expect(sanitizeErrorMessage(error)).toBe('Connection failed');
  });

  it('converts non-Error to string', () => {
    expect(sanitizeErrorMessage('Something went wrong')).toBe('Something went wrong');
  });

  it('redacts emails from error messages', () => {
    const error = new Error('User john@example.com not found');
    const result = sanitizeErrorMessage(error);
    expect(result).not.toContain('john@example.com');
    expect(result).toContain('[EMAIL]');
  });

  it('redacts UUID-like IDs from error messages', () => {
    const error = new Error('Error for user_id=550e8400-e29b-41d4-a716-446655440000');
    const result = sanitizeErrorMessage(error);
    expect(result).not.toContain('550e8400-e29b-41d4-a716-446655440000');
    expect(result).toContain('[ID]');
  });

  it('replaces key constraint violations', () => {
    const error = new Error('ERROR: duplicate key (email)=(john@example.com)');
    const result = sanitizeErrorMessage(error);
    expect(result).toContain('key constraint violation');
  });
});

describe('safeLogger', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('log', () => {
    it('calls prodConsole.log with [SAFE] prefix', () => {
      safeLogger.log({ name: 'Alice', email: 'alice@school.edu' });
      expect(mockProdConsole.log).toHaveBeenCalledWith(
        '[SAFE]',
        expect.objectContaining({ email: '[REDACTED]' })
      );
    });

    it('redacts PII from string args', () => {
      safeLogger.log('Email is user@example.com');
      expect(mockProdConsole.log).toHaveBeenCalledWith('[SAFE]', expect.stringContaining('[EMAIL]'));
    });
  });

  describe('error', () => {
    it('calls prodConsole.error with [SAFE] prefix', () => {
      safeLogger.error({ code: 500, email: 'admin@school.edu' });
      expect(mockProdConsole.error).toHaveBeenCalledWith(
        '[SAFE]',
        expect.objectContaining({ email: '[REDACTED]' })
      );
    });
  });

  describe('warn', () => {
    it('calls prodConsole.warn with [SAFE] prefix', () => {
      safeLogger.warn('Warning for user@school.edu');
      expect(mockProdConsole.warn).toHaveBeenCalledWith('[SAFE]', expect.stringContaining('[EMAIL]'));
    });
  });

  describe('logRow', () => {
    it('logs row number, status, and optional message', () => {
      safeLogger.logRow(5, 'processing', 'Importing student');
      expect(mockProdConsole.log).toHaveBeenCalledWith(
        '[SAFE] Row 5: processing - Importing student'
      );
    });

    it('logs row without optional message', () => {
      safeLogger.logRow(10, 'success');
      expect(mockProdConsole.log).toHaveBeenCalledWith('[SAFE] Row 10: success');
    });

    it('logs error status', () => {
      safeLogger.logRow(3, 'error', 'Parse failed');
      expect(mockProdConsole.log).toHaveBeenCalledWith('[SAFE] Row 3: error - Parse failed');
    });
  });

  describe('logMetrics', () => {
    it('logs aggregate metrics', () => {
      safeLogger.logMetrics({ total: 100, success: 95, failed: 5 });
      expect(mockProdConsole.log).toHaveBeenCalledWith('[SAFE] Metrics:', {
        total: 100,
        success: 95,
        failed: 5,
      });
    });

    it('accepts custom metric keys', () => {
      safeLogger.logMetrics({ processed: 50, skipped: 10, duration: 1200 });
      expect(mockProdConsole.log).toHaveBeenCalledWith(
        '[SAFE] Metrics:',
        expect.objectContaining({ processed: 50 })
      );
    });
  });
});
