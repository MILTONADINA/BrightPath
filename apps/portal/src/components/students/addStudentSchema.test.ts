import { describe, it, expect } from 'vitest';
import { addStudentFormSchema } from './addStudentSchema';

const base = {
  full_name: 'Grace Achieng',
  date_of_birth: '2012-05-04',
  gender: 'female' as const,
  admission_number: 'ADM-0099',
  admission_date: '2026-01-15',
};

describe('addStudentFormSchema', () => {
  it('accepts the required identity fields with optional contact fields left blank', () => {
    expect(addStudentFormSchema.safeParse({ ...base, email: '', guardian_email: '' }).success).toBe(true);
  });

  it('rejects a name shorter than two characters and an invalid email', () => {
    const result = addStudentFormSchema.safeParse({ ...base, full_name: 'G', email: 'not-an-email' });
    expect(result.success).toBe(false);
    if (result.success) return;
    const messages = result.error.issues.map((issue) => issue.message);
    expect(messages).toContain('Name must be at least 2 characters');
    expect(messages).toContain('Invalid email address');
  });

  it('requires class section and academic year to be chosen together', () => {
    const result = addStudentFormSchema.safeParse({ ...base, class_section_id: 'sec-1' });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.issues).toEqual([
      expect.objectContaining({
        path: ['academic_year_id'],
        message: 'Class section and academic year must be selected together',
      }),
    ]);
  });
});
