import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

import { SchoolAdminSignupPersonalInfo } from '@/pages/SchoolAdminSignupPersonalInfo';
import type { SignupFormData } from '@/pages/hooks/useSchoolAdminSignup';

const baseFormData: SignupFormData = {
  fullName: 'Amina Odhiambo',
  email: 'amina@school.ke',
  password: '',
  schoolName: 'Hillside Academy',
  schoolLevel: 'primary',
  country: 'KE',
  acceptedTerms: false,
};

describe('SchoolAdminSignupPersonalInfo', () => {
  it('shows required name and email fields pre-filled from form data, plus a password field', () => {
    render(<SchoolAdminSignupPersonalInfo formData={baseFormData} setFormData={vi.fn()} errors={{}} />);
    const name = screen.getByRole('textbox', { name: /Full name/ });
    const email = screen.getByRole('textbox', { name: /Email address/ });
    expect(name).toHaveValue('Amina Odhiambo');
    expect(name).toBeRequired();
    expect(email).toHaveValue('amina@school.ke');
    expect(email).toHaveAttribute('type', 'email');
    expect(screen.getByPlaceholderText('At least 8 characters')).toBeInTheDocument();
  });

  it('shows each field error as helper text and marks that field invalid', () => {
    render(
      <SchoolAdminSignupPersonalInfo
        formData={baseFormData}
        setFormData={vi.fn()}
        errors={{ fullName: 'Required', email: 'Invalid email' }}
      />,
    );
    expect(screen.getByText('Required')).toBeInTheDocument();
    expect(screen.getByText('Invalid email')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /Full name/ })).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('textbox', { name: /Email address/ })).toHaveAttribute('aria-invalid', 'true');
  });

  it('writes edits back through setFormData preserving the other fields', () => {
    const setFormData = vi.fn();
    render(<SchoolAdminSignupPersonalInfo formData={baseFormData} setFormData={setFormData} errors={{}} />);
    fireEvent.change(screen.getByRole('textbox', { name: /Email address/ }), { target: { value: 'head@school.ke' } });
    expect(setFormData).toHaveBeenLastCalledWith({ ...baseFormData, email: 'head@school.ke' });
    fireEvent.change(screen.getByPlaceholderText('At least 8 characters'), { target: { value: 'S3cure!pass' } });
    expect(setFormData).toHaveBeenLastCalledWith({ ...baseFormData, password: 'S3cure!pass' });
  });
});
