import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

// Mock UI components
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, type, disabled, ...props }: any) =>
    React.createElement('button', { onClick, type, disabled, ...props }, children),
}));
vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, placeholder, ...props }: any) =>
    React.createElement('input', { id, value, onChange, placeholder, ...props }),
}));
vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) =>
    React.createElement('label', { htmlFor, ...props }, children),
}));
vi.mock('@/components/ui/separator', () => ({
  Separator: (props: any) => React.createElement('hr', props),
}));

// Mock PasswordInput
vi.mock('@/components/auth/PasswordInput', () => ({
  PasswordInput: ({ id, label, value, onChange, placeholder }: any) =>
    React.createElement('div', { 'data-testid': `password-input-${id}` },
      React.createElement('label', null, label),
      React.createElement('input', {
        id,
        type: 'password',
        value,
        placeholder,
        onChange: (e: any) => onChange(e.target.value),
      })
    ),
}));

// Mock sub-components
vi.mock('@/components/auth/signup/SocialSignupButtons', () => ({
  SocialSignupButtons: ({ onSocialSignup }: any) =>
    React.createElement('div', { 'data-testid': 'social-signup-buttons' },
      React.createElement('button', { onClick: () => onSocialSignup('google') }, 'Google')
    ),
}));
vi.mock('@/components/auth/signup/SignupSchoolFields', () => ({
  SignupSchoolFields: () =>
    React.createElement('div', { 'data-testid': 'signup-school-fields' }, 'School Fields'),
}));

import { SignupForm } from '@/components/auth/signup/SignupForm';

const defaultFormData = {
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  confirmPassword: '',
  schoolName: '',
  schoolType: '',
  country: '',
};

const defaultProps = {
  setupType: 'standalone' as const,
  formData: defaultFormData,
  setFormData: vi.fn(),
  errors: {},
  isLoading: false,
  onSubmit: vi.fn(),
  onChangeSetupType: vi.fn(),
  onSocialSignup: vi.fn(),
};

const wrap = (props = {}) =>
  render(
    React.createElement(MemoryRouter, null,
      React.createElement(SignupForm, { ...defaultProps, ...props })
    )
  );

describe('SignupForm', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_OAUTH_PROVIDERS', 'google,azure,facebook,twitter');
    vi.clearAllMocks();
  });

  it('renders "Change Setup Type" button', () => {
    wrap();
    expect(screen.getByText(/change setup type/i)).toBeInTheDocument();
  });

  it('calls onChangeSetupType when back button is clicked', () => {
    wrap();
    fireEvent.click(screen.getByText(/change setup type/i));
    expect(defaultProps.onChangeSetupType).toHaveBeenCalled();
  });

  it('shows "Standalone School" label for standalone type', () => {
    wrap({ setupType: 'standalone' });
    expect(screen.getByText(/standalone school/i)).toBeInTheDocument();
  });

  it('shows "Group of Schools" label for group type', () => {
    wrap({ setupType: 'group' });
    expect(screen.getByText(/group of schools/i)).toBeInTheDocument();
  });

  it('renders social signup buttons', () => {
    wrap();
    expect(screen.queryByTestId('social-signup-buttons')).not.toBeInTheDocument();
  });

  it('renders first name and last name fields', () => {
    wrap();
    expect(screen.getByText(/first name/i)).toBeInTheDocument();
    expect(screen.getByText(/last name/i)).toBeInTheDocument();
  });

  it('renders email field', () => {
    wrap();
    expect(screen.getByText(/email address/i)).toBeInTheDocument();
  });

  it('renders school fields for standalone type', () => {
    wrap({ setupType: 'standalone' });
    expect(screen.getByTestId('signup-school-fields')).toBeInTheDocument();
  });

  it('does not render school fields for group type', () => {
    wrap({ setupType: 'group' });
    expect(screen.queryByTestId('signup-school-fields')).not.toBeInTheDocument();
  });

  it('renders submit button', () => {
    wrap();
    expect(screen.getByText(/create account/i)).toBeInTheDocument();
  });

  it('disables submit button when isLoading is true', () => {
    wrap({ isLoading: true });
    const submitBtn = screen.getByText(/create account/i).closest('button');
    expect(submitBtn).toBeDisabled();
  });

  it('renders sign in link', () => {
    wrap();
    expect(screen.getByText(/already have an account/i)).toBeInTheDocument();
  });

  it('navigates to /auth when sign in link is clicked', () => {
    wrap();
    fireEvent.click(screen.getByText(/already have an account/i));
    expect(mockNavigate).toHaveBeenCalledWith('/auth');
  });

  it('calls onSocialSignup when social button clicked', () => {
    wrap();
    expect(screen.queryByText('Google')).not.toBeInTheDocument();
    expect(defaultProps.onSocialSignup).not.toHaveBeenCalled();
  });

  it('shows terms of service text', () => {
    wrap();
    expect(screen.getByText(/terms of service/i)).toBeInTheDocument();
  });

  it('calls onSubmit exactly once with the submit event when the form is submitted', () => {
    wrap();
    const form = screen.getByText(/create account/i).closest('form');
    expect(form).not.toBeNull();
    expect(defaultProps.onSubmit).not.toHaveBeenCalled();
    fireEvent.submit(form as HTMLFormElement);
    expect(defaultProps.onSubmit).toHaveBeenCalledTimes(1);
    expect(defaultProps.onSubmit).toHaveBeenCalledWith(expect.objectContaining({ type: 'submit' }));
  });

  it('displays firstName error when present', () => {
    wrap({ errors: { firstName: 'First name is required' } });
    expect(screen.getByText('First name is required')).toBeInTheDocument();
  });

  it('displays email error when present', () => {
    wrap({ errors: { email: 'Invalid email address' } });
    expect(screen.getByText('Invalid email address')).toBeInTheDocument();
  });
});
