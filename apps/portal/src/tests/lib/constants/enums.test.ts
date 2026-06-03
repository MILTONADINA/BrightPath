import { describe, it, expect } from 'vitest';

// rbac-constants is imported by enums.ts — mock it to avoid circular deps
vi.mock('@/lib/rbac-constants', () => ({
  APP_ROLES: {
    VENDOR: 'vendor',
    PLATFORM_ADMIN: 'platform_admin',
    OWNER: 'owner',
    SCHOOL_OWNER: 'school_owner',
    ORG_ADMIN: 'org_admin',
    PRINCIPAL: 'principal',
    TEACHER: 'teacher',
    STUDENT: 'student',
    PARENT: 'parent',
  },
}));

import { vi } from 'vitest';
import {
  APP_ROLES,
  TENANT_TIERS,
  APP_NAME,
  APP_VERSION,
  DEFAULT_CURRENCY,
  SUPPORTED_CURRENCIES,
  ATTENDANCE_STATUSES,
  ASSESSMENT_TYPES,
  GRADE_RANGES,
  NOTIFICATION_CHANNELS,
  DATE_FORMAT,
  DATETIME_FORMAT,
  DISPLAY_DATE_FORMAT,
  DISPLAY_DATETIME_FORMAT,
  VALIDATION_RULES,
  STUDENT_STATUSES,
} from '@/lib/constants/enums';

// ------------------------------------------------------------------ APP_ROLES
describe('APP_ROLES', () => {
  it('is a non-empty array', () => {
    expect(APP_ROLES.length).toBeGreaterThan(0);
  });

  it('every entry has a value and a label', () => {
    for (const role of APP_ROLES) {
      expect(typeof role.value).toBe('string');
      expect(role.value.trim().length).toBeGreaterThan(0);
      expect(typeof role.label).toBe('string');
      expect(role.label.trim().length).toBeGreaterThan(0);
    }
  });

  it('labels are title-cased (first letter of each word uppercase)', () => {
    for (const role of APP_ROLES) {
      // Each word in the label should start with uppercase
      const words = role.label.split(' ');
      for (const word of words) {
        expect(word[0]).toBe(word[0].toUpperCase());
      }
    }
  });

  it('labels do not contain underscores', () => {
    for (const role of APP_ROLES) {
      expect(role.label).not.toContain('_');
    }
  });

  it('all role values are unique', () => {
    const values = APP_ROLES.map((r) => r.value);
    expect(new Set(values).size).toBe(values.length);
  });
});

// ------------------------------------------------------------------ TENANT_TIERS
describe('TENANT_TIERS', () => {
  it('contains exactly 6 tiers', () => {
    expect(TENANT_TIERS).toHaveLength(6);
  });

  it('contains free, silver, gold, platinum, diamond, custom', () => {
    const values = TENANT_TIERS.map((t) => t.value);
    expect(values).toContain('free');
    expect(values).toContain('silver');
    expect(values).toContain('gold');
    expect(values).toContain('platinum');
    expect(values).toContain('diamond');
    expect(values).toContain('custom');
  });

  it('all tier values are unique', () => {
    const values = TENANT_TIERS.map((t) => t.value);
    expect(new Set(values).size).toBe(values.length);
  });

  it('all tiers have non-empty labels', () => {
    for (const tier of TENANT_TIERS) {
      expect(tier.label.trim().length).toBeGreaterThan(0);
    }
  });
});

// ------------------------------------------------------------------ app identity
describe('app identity constants', () => {
  it('APP_NAME is a non-empty string', () => {
    expect(typeof APP_NAME).toBe('string');
    expect(APP_NAME.trim().length).toBeGreaterThan(0);
  });

  it('APP_VERSION matches semver pattern', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('DEFAULT_CURRENCY is KES', () => {
    expect(DEFAULT_CURRENCY).toBe('KES');
  });

  it('SUPPORTED_CURRENCIES contains KES, USD, EUR, GBP', () => {
    expect(SUPPORTED_CURRENCIES).toContain('KES');
    expect(SUPPORTED_CURRENCIES).toContain('USD');
    expect(SUPPORTED_CURRENCIES).toContain('EUR');
    expect(SUPPORTED_CURRENCIES).toContain('GBP');
  });
});

// ------------------------------------------------------------------ ATTENDANCE_STATUSES
describe('ATTENDANCE_STATUSES (enums)', () => {
  it('contains present, absent, late, excused', () => {
    const values = ATTENDANCE_STATUSES.map((s) => s.value);
    expect(values).toContain('present');
    expect(values).toContain('absent');
    expect(values).toContain('late');
    expect(values).toContain('excused');
  });

  it('all statuses have labels', () => {
    for (const s of ATTENDANCE_STATUSES) {
      expect(s.label.trim().length).toBeGreaterThan(0);
    }
  });
});

// ------------------------------------------------------------------ ASSESSMENT_TYPES
describe('ASSESSMENT_TYPES', () => {
  it('contains exam, test, quiz, assignment, project', () => {
    const values = ASSESSMENT_TYPES.map((t) => t.value);
    expect(values).toContain('exam');
    expect(values).toContain('test');
    expect(values).toContain('quiz');
    expect(values).toContain('assignment');
    expect(values).toContain('project');
  });

  it('has no duplicate type values', () => {
    const values = ASSESSMENT_TYPES.map((t) => t.value);
    expect(new Set(values).size).toBe(values.length);
  });
});

// ------------------------------------------------------------------ GRADE_RANGES
describe('GRADE_RANGES', () => {
  it('has 5 grade levels', () => {
    expect(GRADE_RANGES).toHaveLength(5);
  });

  it('covers full range from 0 to 100', () => {
    const minScore = Math.min(...GRADE_RANGES.map((r) => r.min));
    const maxScore = Math.max(...GRADE_RANGES.map((r) => r.max));
    expect(minScore).toBe(0);
    expect(maxScore).toBe(100);
  });

  it('grade A requires >= 90', () => {
    const a = GRADE_RANGES.find((r) => r.grade === 'A');
    expect(a!.min).toBeGreaterThanOrEqual(90);
  });

  it('grade F covers 0–59', () => {
    const f = GRADE_RANGES.find((r) => r.grade === 'F');
    expect(f!.min).toBe(0);
    expect(f!.max).toBeLessThanOrEqual(59);
  });

  it('all color values use semantic tokens (no raw hex/rgb)', () => {
    for (const range of GRADE_RANGES) {
      expect(range.color).not.toMatch(/#[0-9a-fA-F]{3,6}/);
      expect(range.color).not.toMatch(/^rgb/);
    }
  });

  it('grades A–F all present', () => {
    const grades = GRADE_RANGES.map((r) => r.grade);
    expect(grades).toContain('A');
    expect(grades).toContain('B');
    expect(grades).toContain('C');
    expect(grades).toContain('D');
    expect(grades).toContain('F');
  });
});

// ------------------------------------------------------------------ NOTIFICATION_CHANNELS
describe('NOTIFICATION_CHANNELS', () => {
  it('contains email, sms, whatsapp, push', () => {
    const values = NOTIFICATION_CHANNELS.map((c) => c.value);
    expect(values).toContain('email');
    expect(values).toContain('sms');
    expect(values).toContain('whatsapp');
    expect(values).toContain('push');
  });

  it('all channels have non-empty labels', () => {
    for (const ch of NOTIFICATION_CHANNELS) {
      expect(ch.label.trim().length).toBeGreaterThan(0);
    }
  });
});

// ------------------------------------------------------------------ date formats
describe('date format constants', () => {
  it('DATE_FORMAT is yyyy-MM-dd', () => {
    expect(DATE_FORMAT).toBe('yyyy-MM-dd');
  });

  it('DATETIME_FORMAT includes date and time', () => {
    expect(DATETIME_FORMAT).toContain('HH:mm');
    expect(DATETIME_FORMAT).toContain('yyyy');
  });

  it('DISPLAY_DATE_FORMAT is human-readable', () => {
    expect(DISPLAY_DATE_FORMAT).toContain('MMM');
    expect(DISPLAY_DATE_FORMAT).toContain('yyyy');
  });

  it('DISPLAY_DATETIME_FORMAT includes time', () => {
    expect(DISPLAY_DATETIME_FORMAT).toContain('HH:mm');
  });
});

// ------------------------------------------------------------------ VALIDATION_RULES
describe('VALIDATION_RULES', () => {
  it('MIN_PASSWORD_LENGTH is at least 8', () => {
    expect(VALIDATION_RULES.MIN_PASSWORD_LENGTH).toBeGreaterThanOrEqual(8);
  });

  it('MAX_FILE_SIZE is a positive number', () => {
    expect(VALIDATION_RULES.MAX_FILE_SIZE).toBeGreaterThan(0);
  });

  it('ALLOWED_IMAGE_TYPES includes JPEG and PNG', () => {
    expect(VALIDATION_RULES.ALLOWED_IMAGE_TYPES).toContain('image/jpeg');
    expect(VALIDATION_RULES.ALLOWED_IMAGE_TYPES).toContain('image/png');
  });

  it('ALLOWED_DOCUMENT_TYPES includes PDF', () => {
    expect(VALIDATION_RULES.ALLOWED_DOCUMENT_TYPES).toContain('application/pdf');
  });

  it('PHONE_REGEX is a RegExp', () => {
    expect(VALIDATION_RULES.PHONE_REGEX).toBeInstanceOf(RegExp);
  });

  it('PHONE_REGEX matches valid Kenyan numbers', () => {
    expect(VALIDATION_RULES.PHONE_REGEX.test('+254712345678')).toBe(true);
    expect(VALIDATION_RULES.PHONE_REGEX.test('0712345678')).toBe(true);
  });

  it('PHONE_REGEX rejects invalid numbers', () => {
    expect(VALIDATION_RULES.PHONE_REGEX.test('123456')).toBe(false);
    expect(VALIDATION_RULES.PHONE_REGEX.test('notaphone')).toBe(false);
  });

  it('EMAIL_REGEX is a RegExp', () => {
    expect(VALIDATION_RULES.EMAIL_REGEX).toBeInstanceOf(RegExp);
  });

  it('EMAIL_REGEX matches valid emails', () => {
    expect(VALIDATION_RULES.EMAIL_REGEX.test('user@school.ke')).toBe(true);
  });

  it('EMAIL_REGEX rejects invalid emails', () => {
    expect(VALIDATION_RULES.EMAIL_REGEX.test('notanemail')).toBe(false);
  });
});

// ------------------------------------------------------------------ STUDENT_STATUSES
describe('STUDENT_STATUSES', () => {
  it('contains active, graduated, suspended, withdrawn', () => {
    const values = STUDENT_STATUSES.map((s) => s.value);
    expect(values).toContain('active');
    expect(values).toContain('graduated');
    expect(values).toContain('suspended');
    expect(values).toContain('withdrawn');
  });

  it('all statuses have non-empty labels', () => {
    for (const s of STUDENT_STATUSES) {
      expect(s.label.trim().length).toBeGreaterThan(0);
    }
  });

  it('all status values are unique', () => {
    const values = STUDENT_STATUSES.map((s) => s.value);
    expect(new Set(values).size).toBe(values.length);
  });
});
