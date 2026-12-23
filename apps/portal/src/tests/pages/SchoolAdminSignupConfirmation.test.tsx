import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { SchoolAdminSignupConfirmation } from '@/pages/SchoolAdminSignupConfirmation';

describe('SchoolAdminSignupConfirmation', () => {
  it('shows an enabled submit button, the sign-in link and the terms notice when idle', () => {
    render(<SchoolAdminSignupConfirmation isLoading={false} navigate={vi.fn()} />);
    const submit = screen.getByRole('button', { name: 'Create Account & Continue' });
    expect(submit).toBeEnabled();
    expect(submit).toHaveAttribute('type', 'submit');
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.getByText('By creating an account, you agree to our Terms of Service')).toBeInTheDocument();
  });

  it('disables submit and shows a spinner while the account is being created', () => {
    render(<SchoolAdminSignupConfirmation isLoading={true} navigate={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Create Account & Continue' })).toBeDisabled();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('navigates to /auth when "Sign in" is clicked', () => {
    const navigate = vi.fn();
    render(<SchoolAdminSignupConfirmation isLoading={false} navigate={navigate} />);
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(navigate).toHaveBeenCalledWith('/auth');
  });
});
