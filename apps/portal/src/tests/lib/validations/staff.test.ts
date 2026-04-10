import { describe, it, expect } from 'vitest';
import { staffSchema } from '@/lib/validations/staff';

const VALID_UUID = '550e8400-e29b-41d4-a716-446655440000';
const PAST_DATE = new Date('1990-06-15'); // birthdate for 34-year-old

describe('staffSchema', () => {
  const validStaff = {
    full_name: 'Jane Wanjiru',
    email: 'jane.wanjiru@school.ac.ke',
    phone: '+254712345678',
    hire_date: new Date('2020-01-15'),
    department_id: VALID_UUID,
  };

  it('accepts a valid minimal staff record', () => {
    expect(() => staffSchema.parse(validStaff)).not.toThrow();
  });

  it('accepts a fully populated staff record', () => {
    expect(() =>
      staffSchema.parse({
        ...validStaff,
        date_of_birth: PAST_DATE,
        employee_number: 'EMP-001',
        role: 'teacher' as const,
        specialization: 'Mathematics',
      })
    ).not.toThrow();
  });

  describe('full_name', () => {
    it('rejects names shorter than 2 characters', () => {
      expect(() => staffSchema.parse({ ...validStaff, full_name: 'A' })).toThrow();
    });

    it('rejects names with numbers', () => {
      expect(() => staffSchema.parse({ ...validStaff, full_name: 'Jane2' })).toThrow();
    });

    it('rejects names over 100 characters', () => {
      expect(() =>
        staffSchema.parse({ ...validStaff, full_name: 'A'.repeat(101) })
      ).toThrow();
    });

    it('accepts names with hyphens and apostrophes', () => {
      expect(() =>
        staffSchema.parse({ ...validStaff, full_name: "O'Brien-Smith" })
      ).not.toThrow();
    });
  });

  describe('email', () => {
    it('rejects invalid email format', () => {
      expect(() => staffSchema.parse({ ...validStaff, email: 'not-email' })).toThrow();
    });

    it('rejects email over 255 characters', () => {
      expect(() =>
        staffSchema.parse({ ...validStaff, email: 'a'.repeat(250) + '@b.com' })
      ).toThrow();
    });
  });

  describe('phone', () => {
    it('rejects phone numbers that are too short', () => {
      expect(() => staffSchema.parse({ ...validStaff, phone: '123' })).toThrow();
    });

    it('accepts international format phone', () => {
      expect(() =>
        staffSchema.parse({ ...validStaff, phone: '+256701234567' })
      ).not.toThrow();
    });
  });

  describe('date_of_birth', () => {
    it('is optional', () => {
      expect(() => staffSchema.parse(validStaff)).not.toThrow();
    });

    it('rejects future date of birth', () => {
      const future = new Date(Date.now() + 86400000);
      expect(() =>
        staffSchema.parse({ ...validStaff, date_of_birth: future })
      ).toThrow();
    });

    it('rejects ages under 18', () => {
      const under18 = new Date(Date.now() - 17 * 365 * 24 * 60 * 60 * 1000);
      expect(() =>
        staffSchema.parse({ ...validStaff, date_of_birth: under18 })
      ).toThrow();
    });

    it('rejects ages over 70', () => {
      // Use 72 years to ensure the floor calculation yields >= 71 regardless of leap years
      const over70 = new Date(Date.now() - 72 * 365.25 * 24 * 60 * 60 * 1000);
      expect(() =>
        staffSchema.parse({ ...validStaff, date_of_birth: over70 })
      ).toThrow();
    });
  });

  describe('hire_date', () => {
    it('rejects future hire date', () => {
      const future = new Date(Date.now() + 86400000);
      expect(() =>
        staffSchema.parse({ ...validStaff, hire_date: future })
      ).toThrow();
    });
  });

  describe('department_id', () => {
    it('rejects invalid UUID', () => {
      expect(() =>
        staffSchema.parse({ ...validStaff, department_id: 'not-a-uuid' })
      ).toThrow();
    });
  });

  describe('role', () => {
    it('is optional', () => {
      expect(() => staffSchema.parse(validStaff)).not.toThrow();
    });

    it('accepts valid roles', () => {
      const roles = ['teacher', 'admin', 'principal', 'hod', 'finance', 'exam_officer'] as const;
      roles.forEach((role) => {
        expect(() =>
          staffSchema.parse({ ...validStaff, role })
        ).not.toThrow();
      });
    });

    it('rejects invalid role', () => {
      expect(() =>
        staffSchema.parse({ ...validStaff, role: 'janitor' })
      ).toThrow();
    });
  });

  describe('employee_number', () => {
    it('is optional', () => {
      expect(() => staffSchema.parse(validStaff)).not.toThrow();
    });

    it('rejects employee_number shorter than 3 characters', () => {
      expect(() =>
        staffSchema.parse({ ...validStaff, employee_number: 'AB' })
      ).toThrow();
    });

    it('rejects lowercase employee_number', () => {
      expect(() =>
        staffSchema.parse({ ...validStaff, employee_number: 'emp-001' })
      ).toThrow();
    });
  });
});
