import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const auth = vi.hoisted(() => ({ login: vi.fn() }));
vi.mock('@/lib/auth/usernameAuth', () => ({
  loginWithUsernameOrEmail: (...args: unknown[]) => auth.login(...args),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, type, disabled, ...props }: any) => (
    <button type={type || 'button'} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/shared/ErrorSummary', () => ({
  ErrorSummary: ({ errors }: any) => errors?.length > 0 ? <div data-testid="error-summary" /> : null,
}));

import { UsernameLoginForm } from '@/components/auth/UsernameLoginForm';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('UsernameLoginForm', () => {
  it('blocks an empty submission with field errors and never calls loginWithUsernameOrEmail', async () => {
    auth.login.mockReset();
    const { getByText, findByTestId, container } = wrap(<UsernameLoginForm />);
    fireEvent.click(getByText('Sign in'));
    expect(await findByTestId('error-summary')).toBeTruthy();
    expect(container.querySelector('#identifier-error')).not.toBeNull();
    expect(container.querySelector('#password-error')).not.toBeNull();
    expect(container.querySelector('#identifier')?.getAttribute('aria-invalid')).toBe('true');
    expect(auth.login).not.toHaveBeenCalled();
  });

  it('renders Username or Email label', () => {
    const { getByText } = wrap(<UsernameLoginForm />);
    expect(getByText(/Username or Email/)).toBeTruthy();
  });

  it('renders Password label', () => {
    const { getByText } = wrap(<UsernameLoginForm />);
    expect(getByText('Password')).toBeTruthy();
  });

  it('renders the Sign in button', () => {
    const { getByText } = wrap(<UsernameLoginForm />);
    expect(getByText('Sign in')).toBeTruthy();
  });

  it('renders input fields', () => {
    const { getAllByTestId } = wrap(<UsernameLoginForm />);
    expect(getAllByTestId('input').length).toBeGreaterThanOrEqual(2);
  });

  it('renders identifier input with correct placeholder', () => {
    const { getByPlaceholderText } = wrap(<UsernameLoginForm />);
    expect(getByPlaceholderText('john.doe or john@example.com')).toBeTruthy();
  });

  it('renders password input with correct placeholder', () => {
    const { getByPlaceholderText } = wrap(<UsernameLoginForm />);
    expect(getByPlaceholderText('Enter your password')).toBeTruthy();
  });

  it('renders a form element', () => {
    const { container } = wrap(<UsernameLoginForm />);
    expect(container.querySelector('form')).toBeTruthy();
  });

  it('does not show error alert by default', () => {
    const { queryByTestId } = wrap(<UsernameLoginForm />);
    // No error state at initial render
    expect(queryByTestId('alert')).toBeNull();
  });

  it('renders submit button with type submit', () => {
    const { container } = wrap(<UsernameLoginForm />);
    const submitBtn = container.querySelector('button[type="submit"]');
    expect(submitBtn).toBeTruthy();
  });
});
