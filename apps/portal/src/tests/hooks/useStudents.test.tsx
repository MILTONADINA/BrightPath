import { describe, expect, it } from 'vitest';
import {
  computeFullName,
  studentSchema,
  type StudentFormData,
} from '@/lib/validations/student';

function yearsAgo(years: number): Date {
  const date = new Date();
  date.setFullYear(date.getFullYear() - years);
  return date;
}

function validStudent(overrides: Partial<StudentFormData> = {}): StudentFormData {
  return {
    first_name: 'Amina',
    middle_name: '',
    last_name: 'Kamau',
    preferred_name: '',
    email: 'amina@example.com',
    phone: '+254 712 345 678',
    date_of_birth: yearsAgo(12),
    gender: 'female',
    nationality: 'KE',
    national_id: '',
    special_needs: '',
    admission_number: 'ADM-2025-001',
    admission_date: yearsAgo(1),
    guardian_title: 'Mrs',
    guardian_first_name: 'Wanjiku',
    guardian_last_name: 'Kamau',
    guardian_phone: '+254 722 345 678',
    guardian_phone_secondary: '',
    guardian_email: 'wanjiku@example.com',
    guardian_address: '',
    guardian_occupation: '',
    guardian_employer: '',
    guardian_relationship: 'mother',
    known_allergies: '',
    current_medications: '',
    medical_conditions: '',
    disabilities: '',
    insurance_provider: '',
    insurance_policy_number: '',
    emergency_medical_contact: '',
    special_dietary_requirements: '',
    ...overrides,
  };
}

function issuesFor(field: keyof StudentFormData, value: unknown) {
  const result = studentSchema.safeParse(
    validStudent({ [field]: value } as Partial<StudentFormData>),
  );
  return result.success
    ? []
    : result.error.issues.filter((issue) => issue.path[0] === field);
}

describe('student product validation', () => {
  it('accepts a complete valid student record', () => {
    expect(studentSchema.safeParse(validStudent()).success).toBe(true);
  });

  it('accepts the documented admission-number format', () => {
    expect(issuesFor('admission_number', 'ADM-2025-001')).toHaveLength(0);
  });

  it('rejects lowercase admission numbers', () => {
    expect(issuesFor('admission_number', 'adm-2025-001')).not.toHaveLength(0);
  });

  it('accepts a valid student email', () => {
    expect(issuesFor('email', 'student@example.com')).toHaveLength(0);
  });

  it('rejects an invalid student email', () => {
    expect(issuesFor('email', 'invalid-email')).not.toHaveLength(0);
  });

  it('accepts every gender represented by the product schema', () => {
    for (const gender of ['male', 'female', 'other'] as const) {
      expect(issuesFor('gender', gender)).toHaveLength(0);
    }
  });

  it('rejects a gender outside the product schema', () => {
    expect(issuesFor('gender', 'prefer_not_to_say')).not.toHaveLength(0);
  });

  it('rejects a future date of birth', () => {
    expect(issuesFor('date_of_birth', new Date(Date.now() + 86_400_000))).not.toHaveLength(0);
  });

  it('rejects students younger than three', () => {
    expect(issuesFor('date_of_birth', yearsAgo(2))).not.toHaveLength(0);
  });

  it('rejects students older than twenty-five', () => {
    expect(issuesFor('date_of_birth', yearsAgo(27))).not.toHaveLength(0);
  });

  it('accepts an ISO alpha-2 nationality', () => {
    expect(issuesFor('nationality', 'NG')).toHaveLength(0);
  });

  it('rejects a lowercase nationality', () => {
    expect(issuesFor('nationality', 'ke')).not.toHaveLength(0);
  });

  it('accepts an African international guardian phone number', () => {
    expect(issuesFor('guardian_phone', '+233 24 123 4567')).toHaveLength(0);
  });

  it('rejects a guardian phone number containing letters', () => {
    expect(issuesFor('guardian_phone', '+254 CALL-ME')).not.toHaveLength(0);
  });

  it('computes a full name with the middle name', () => {
    expect(computeFullName(validStudent({ middle_name: 'Njeri' }))).toBe('Amina Njeri Kamau');
  });

  it('does not leave extra spaces when the middle name is absent', () => {
    expect(computeFullName(validStudent({ middle_name: '' }))).toBe('Amina Kamau');
  });

  it('rejects a first name longer than the product maximum', () => {
    expect(issuesFor('first_name', 'A'.repeat(101))).not.toHaveLength(0);
  });
});
