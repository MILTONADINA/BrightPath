import { describe, it, expect } from 'vitest';
import {
  splitFullName,
  toCreateStudentInput,
  type StudentFormValues,
} from '@/lib/api/students/create-input';

/**
 * The exact whitelist accepted by the backend CreateStudentDto. The backend
 * pipe runs with forbidNonWhitelisted, so any payload key NOT in this set
 * produces a 400 VALIDATION.FAILED. This list mirrors
 * backend/src/students/dto/create-student.dto.ts.
 */
const DTO_WHITELIST = new Set([
  'first_name',
  'middle_name',
  'last_name',
  'preferred_name',
  'admission_number',
  'date_of_birth',
  'gender',
  'nationality',
  'national_id',
  'email',
  'phone',
  'special_needs',
  'enrollment_date',
  'guardian_title',
  'guardian_first_name',
  'guardian_last_name',
  'guardian_phone',
  'guardian_phone_secondary',
  'guardian_email',
  'guardian_address',
  'guardian_occupation',
  'guardian_employer',
  'guardian_relationship',
  'blood_group',
  'genotype',
  'known_allergies',
  'current_medications',
  'medical_conditions',
  'disabilities',
  'insurance_provider',
  'insurance_policy_number',
  'emergency_medical_contact',
  'special_dietary_requirements',
  'class_section_id',
  'academic_year_id',
  'tenant_id',
  'organization_id',
]);

const baseForm: StudentFormValues = {
  full_name: 'Mary Jane Watson',
  email: 'mary@example.com',
  phone: '+254700000000',
  date_of_birth: '2012-04-01',
  gender: 'female',
  admission_number: 'ADM-2025-009',
  admission_date: '2025-01-10',
  guardian_name: 'Peter Parker',
  guardian_phone: '+254711111111',
  guardian_email: 'peter@example.com',
  guardian_relationship: 'Father',
  medical_info: 'Asthma',
  class_section_id: 'cs-1',
  academic_year_id: 'ay-1',
};

describe('splitFullName', () => {
  it('uses the last token as last_name and the rest as first_name', () => {
    expect(splitFullName('Mary Jane Watson')).toEqual({
      first_name: 'Mary Jane',
      last_name: 'Watson',
    });
  });

  it('treats a single token as first_name with empty last_name', () => {
    expect(splitFullName('Madonna')).toEqual({
      first_name: 'Madonna',
      last_name: '',
    });
  });

  it('collapses extra whitespace and handles empty input', () => {
    expect(splitFullName('  John   Doe  ')).toEqual({
      first_name: 'John',
      last_name: 'Doe',
    });
    expect(splitFullName('   ')).toEqual({ first_name: '', last_name: '' });
  });
});

describe('toCreateStudentInput', () => {
  it('maps the form shape to the DTO fields', () => {
    const out = toCreateStudentInput(baseForm);
    expect(out).toEqual({
      first_name: 'Mary Jane',
      last_name: 'Watson',
      admission_number: 'ADM-2025-009',
      date_of_birth: '2012-04-01',
      gender: 'female',
      enrollment_date: '2025-01-10',
      email: 'mary@example.com',
      phone: '+254700000000',
      special_needs: 'Asthma',
      guardian_first_name: 'Peter',
      guardian_last_name: 'Parker',
      guardian_phone: '+254711111111',
      guardian_email: 'peter@example.com',
      guardian_relationship: 'Father',
      class_section_id: 'cs-1',
      academic_year_id: 'ay-1',
    });
  });

  it('REGRESSION: every produced key is in the backend DTO whitelist', () => {
    const out = toCreateStudentInput(baseForm);
    expect(Object.keys(out).length).toBeGreaterThan(0);
    for (const key of Object.keys(out)) {
      expect(DTO_WHITELIST.has(key)).toBe(true);
    }
  });

  it('never emits the rejected raw form keys', () => {
    const out = toCreateStudentInput(baseForm);
    expect(out).not.toHaveProperty('full_name');
    expect(out).not.toHaveProperty('admission_date');
    expect(out).not.toHaveProperty('guardian_name');
    expect(out).not.toHaveProperty('medical_info');
  });

  it('drops empty optional fields instead of sending blanks', () => {
    const out = toCreateStudentInput({
      full_name: 'Solo',
      date_of_birth: '2015-06-06',
      gender: 'male',
      admission_number: 'ADM-1',
      admission_date: '2025-02-02',
    });
    expect(out).toEqual({
      first_name: 'Solo',
      last_name: '',
      admission_number: 'ADM-1',
      date_of_birth: '2015-06-06',
      gender: 'male',
      enrollment_date: '2025-02-02',
    });
    expect(out).not.toHaveProperty('email');
    expect(out).not.toHaveProperty('special_needs');
    expect(out).not.toHaveProperty('guardian_first_name');
  });

  it.each([
    { class_section_id: 'cs-1', academic_year_id: undefined },
    { class_section_id: undefined, academic_year_id: 'ay-1' },
  ])('rejects a partial initial-enrollment pair: %o', (partial) => {
    expect(() => toCreateStudentInput({ ...baseForm, ...partial })).toThrow(
      /must be provided together/i
    );
  });
});
