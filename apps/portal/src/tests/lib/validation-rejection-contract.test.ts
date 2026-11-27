import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { validateFormData } from '@/lib/input-sanitization';
import { validateSignupForm } from '@/pages/hooks/useSchoolAdminSignup/schema';

describe('invalid-input feedback uses actual validator issues', () => {
  it('returns all nested field errors without modifying rejected input', () => {
    const input = { learner: { name: '' }, email: 'not-an-email' };
    const schema = z.object({
      learner: z.object({ name: z.string().min(1, 'Name is required') }),
      email: z.string().email('Enter a valid email'),
    });
    expect(validateFormData(input, schema)).toEqual({ valid: false, errors: {
      'learner.name': 'Name is required',
      email: 'Enter a valid email',
    } });
    expect(input).toEqual({ learner: { name: '' }, email: 'not-an-email' });
    const valid = { learner: { name: 'Amina' }, email: 'amina@example.invalid' };
    expect(validateFormData(valid, schema)).toEqual({ valid: true, data: valid });
  });

  it('shows actionable signup field errors rather than an empty rejection', () => {
    const valid = {
      fullName: 'Amina Adina', email: 'amina@example.invalid',
      password: 'LongSecure123!', schoolName: 'Bright School',
      schoolLevel: 'primary', country: 'KE', acceptedTerms: true,
    };
    expect(validateSignupForm(valid)).toEqual({ valid: true });
    expect(validateSignupForm({ ...valid, email: 'bad', schoolName: '' })).toEqual({
      valid: false, errors: {
        email: 'Please enter a valid email address',
        schoolName: 'School/organization name must be at least 2 characters',
      },
    });
    expect(validateSignupForm({ ...valid, acceptedTerms: false })).toEqual({
      valid: false, errors: {
        acceptedTerms: 'You must accept the Privacy Policy and Terms of Service',
      },
    });
  });
});
