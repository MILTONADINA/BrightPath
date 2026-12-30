import { describe, it, expect } from 'vitest';
import {
  studentSchema,
  computeFullName,
  BLOOD_GROUPS,
  GENOTYPES,
  GUARDIAN_RELATIONSHIPS,
} from '@/lib/validations/student';

// A 10-year-old student date of birth
const STUDENT_DOB = new Date(Date.now() - 10 * 365.25 * 24 * 60 * 60 * 1000);
const PAST_DATE = new Date('2022-09-01');

const validStudent = {
  first_name: 'Amara',
  last_name: 'Osei',
  date_of_birth: STUDENT_DOB,
  gender: 'female' as const,
  admission_number: 'ADM-2024-001',
  admission_date: PAST_DATE,
  guardian_first_name: 'Kofi',
  guardian_last_name: 'Osei',
  guardian_phone: '+233201234567',
  guardian_relationship: 'father' as const,
};

describe('studentSchema', () => {
  it('accepts a valid minimal student', () => {
    expect(() => studentSchema.parse(validStudent)).not.toThrow();
  });

  describe('first_name / last_name', () => {
    it('rejects empty first_name', () => {
      expect(() => studentSchema.parse({ ...validStudent, first_name: '' })).toThrow();
    });

    it('rejects first_name over 100 characters', () => {
      expect(() =>
        studentSchema.parse({ ...validStudent, first_name: 'A'.repeat(101) })
      ).toThrow();
    });

    it('rejects first_name with numbers', () => {
      expect(() =>
        studentSchema.parse({ ...validStudent, first_name: 'Amara2' })
      ).toThrow();
    });

    it('accepts names with hyphens and apostrophes', () => {
      expect(() =>
        studentSchema.parse({ ...validStudent, first_name: "O'Brien" })
      ).not.toThrow();
    });
  });

  describe('middle_name', () => {
    it('is optional', () => {
      expect(() => studentSchema.parse(validStudent)).not.toThrow();
    });

    it('accepts empty string', () => {
      expect(() =>
        studentSchema.parse({ ...validStudent, middle_name: '' })
      ).not.toThrow();
    });
  });

  describe('date_of_birth', () => {
    it('rejects future dates', () => {
      const future = new Date(Date.now() + 86400000);
      expect(() =>
        studentSchema.parse({ ...validStudent, date_of_birth: future })
      ).toThrow();
    });

    it('rejects age under 3', () => {
      const tooYoung = new Date(Date.now() - 2 * 365 * 24 * 60 * 60 * 1000);
      expect(() =>
        studentSchema.parse({ ...validStudent, date_of_birth: tooYoung })
      ).toThrow();
    });

    it('rejects age over 25', () => {
      // Use 27 years to ensure the floor calculation yields >= 26 regardless of leap years
      const tooOld = new Date(Date.now() - 27 * 365.25 * 24 * 60 * 60 * 1000);
      expect(() =>
        studentSchema.parse({ ...validStudent, date_of_birth: tooOld })
      ).toThrow();
    });
  });

  describe('gender', () => {
    it('accepts male, female, other', () => {
      expect((['male', 'female', 'other'] as const).length).toBeGreaterThan(0);
      (['male', 'female', 'other'] as const).forEach((gender) => {
        expect(() =>
          studentSchema.parse({ ...validStudent, gender })
        ).not.toThrow();
      });
    });

    it('rejects invalid gender', () => {
      expect(() =>
        studentSchema.parse({ ...validStudent, gender: 'nonbinary' })
      ).toThrow();
    });
  });

  describe('admission_number', () => {
    it('rejects admission_number shorter than 3 characters', () => {
      expect(() =>
        studentSchema.parse({ ...validStudent, admission_number: 'AB' })
      ).toThrow();
    });

    it('rejects lowercase letters', () => {
      expect(() =>
        studentSchema.parse({ ...validStudent, admission_number: 'adm-001' })
      ).toThrow();
    });

    it('rejects over 50 characters', () => {
      expect(() =>
        studentSchema.parse({ ...validStudent, admission_number: 'A'.repeat(51) })
      ).toThrow();
    });

    it('accepts uppercase, numbers, hyphens, slashes', () => {
      expect(() =>
        studentSchema.parse({ ...validStudent, admission_number: 'ADM/2024/001' })
      ).not.toThrow();
    });
  });

  describe('guardian fields', () => {
    it('rejects empty guardian_first_name', () => {
      expect(() =>
        studentSchema.parse({ ...validStudent, guardian_first_name: '' })
      ).toThrow();
    });

    it('rejects invalid guardian phone', () => {
      expect(() =>
        studentSchema.parse({ ...validStudent, guardian_phone: 'abc' })
      ).toThrow();
    });

    it('accepts all valid guardian relationships', () => {
      expect(GUARDIAN_RELATIONSHIPS.length).toBeGreaterThan(0);
      GUARDIAN_RELATIONSHIPS.forEach((rel) => {
        expect(() =>
          studentSchema.parse({ ...validStudent, guardian_relationship: rel })
        ).not.toThrow();
      });
    });

    it('rejects invalid relationship', () => {
      expect(() =>
        studentSchema.parse({ ...validStudent, guardian_relationship: 'cousin' })
      ).toThrow();
    });

    it('optional guardian_email accepts valid email', () => {
      expect(() =>
        studentSchema.parse({ ...validStudent, guardian_email: 'parent@email.com' })
      ).not.toThrow();
    });

    it('optional guardian_email accepts empty string', () => {
      expect(() =>
        studentSchema.parse({ ...validStudent, guardian_email: '' })
      ).not.toThrow();
    });
  });

  describe('medical fields', () => {
    it('accepts valid blood group', () => {
      expect(BLOOD_GROUPS.length).toBeGreaterThan(0);
      BLOOD_GROUPS.forEach((blood_group) => {
        expect(() =>
          studentSchema.parse({ ...validStudent, blood_group })
        ).not.toThrow();
      });
    });

    it('accepts valid genotype', () => {
      expect(GENOTYPES.length).toBeGreaterThan(0);
      GENOTYPES.forEach((genotype) => {
        expect(() =>
          studentSchema.parse({ ...validStudent, genotype })
        ).not.toThrow();
      });
    });

    it('medical fields are optional', () => {
      expect(() => studentSchema.parse(validStudent)).not.toThrow();
    });
  });

  describe('nationality', () => {
    it('accepts 2-letter country codes', () => {
      expect(() =>
        studentSchema.parse({ ...validStudent, nationality: 'KE' })
      ).not.toThrow();
      expect(() =>
        studentSchema.parse({ ...validStudent, nationality: 'NG' })
      ).not.toThrow();
    });

    it('rejects 3-letter codes', () => {
      expect(() =>
        studentSchema.parse({ ...validStudent, nationality: 'KEN' })
      ).toThrow();
    });

    it('accepts empty string', () => {
      expect(() =>
        studentSchema.parse({ ...validStudent, nationality: '' })
      ).not.toThrow();
    });
  });
});

describe('computeFullName()', () => {
  it('joins first, middle, and last name with spaces', () => {
    expect(computeFullName({ first_name: 'Amara', middle_name: 'Joy', last_name: 'Osei' }))
      .toBe('Amara Joy Osei');
  });

  it('omits middle name when not provided', () => {
    expect(computeFullName({ first_name: 'Amara', last_name: 'Osei' }))
      .toBe('Amara Osei');
  });

  it('omits middle name when empty string', () => {
    expect(computeFullName({ first_name: 'Amara', middle_name: '', last_name: 'Osei' }))
      .toBe('Amara Osei');
  });
});

describe('exported constants', () => {
  it('BLOOD_GROUPS contains 8 entries', () => {
    expect(BLOOD_GROUPS).toHaveLength(8);
    expect(BLOOD_GROUPS).toContain('O+');
    expect(BLOOD_GROUPS).toContain('AB-');
  });

  it('GENOTYPES contains 5 entries', () => {
    expect(GENOTYPES).toHaveLength(5);
    expect(GENOTYPES).toContain('AA');
    expect(GENOTYPES).toContain('SS');
  });

  it('GUARDIAN_RELATIONSHIPS contains expected values', () => {
    expect(GUARDIAN_RELATIONSHIPS).toContain('mother');
    expect(GUARDIAN_RELATIONSHIPS).toContain('father');
    expect(GUARDIAN_RELATIONSHIPS).toContain('guardian');
  });
});
