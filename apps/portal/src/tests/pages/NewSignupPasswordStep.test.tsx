import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/components/auth/PasswordInput', () => ({
  PasswordInput: ({ id, label, value, onChange, placeholder }: { id: string; label: string; value: string; onChange: (v: string) => void; placeholder?: string }) => (
    <input id={id} aria-label={label} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...props }: any) => <button {...props}>{children}</button> }));

vi.mock('@mui/material/CircularProgress', () => ({ default: (props: any) => <span {...props} /> }));
vi.mock('@mui/material/Box', () => ({ default: ({ children, component, ...props }: any) => { const Tag = component || 'div'; return <Tag {...props}>{children}</Tag>; } }));
vi.mock('@mui/icons-material/PersonAdd', () => ({ default: (props: any) => <svg {...props} /> }));

import { NewSignupPasswordStep } from '@/pages/NewSignupPasswordStep';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const baseProps = {
  password: '',
  onPasswordChange: vi.fn(),
  confirmPassword: '',
  onConfirmPasswordChange: vi.fn(),
  onSubmit: vi.fn(),
  isLoading: false,
};

describe('NewSignupPasswordStep', () => {
  it('shows the Create Your Password form with Create Password disabled while both fields are empty', () => {
    const { getByText, getByLabelText, getByRole } = wrap(<NewSignupPasswordStep {...baseProps} />);
    expect(getByText('Create Your Password')).toBeInTheDocument();
    expect(getByLabelText('Password *')).toHaveValue('');
    expect(getByLabelText('Confirm Password *')).toHaveValue('');
    expect(getByRole('button', { name: 'Create Password' })).toBeDisabled();
  });

  it('keeps Create Password disabled when only the password is filled', () => {
    const { getByRole } = wrap(<NewSignupPasswordStep {...baseProps} password="Secret123!" />);
    expect(getByRole('button', { name: 'Create Password' })).toBeDisabled();
  });

  it('reports typed values to the change handlers and submits once both are filled', () => {
    const onPasswordChange = vi.fn();
    const onConfirmPasswordChange = vi.fn();
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    const { getByLabelText, getByRole } = wrap(
      <NewSignupPasswordStep
        {...baseProps}
        password="Secret123!"
        confirmPassword="Secret123!"
        onPasswordChange={onPasswordChange}
        onConfirmPasswordChange={onConfirmPasswordChange}
        onSubmit={onSubmit}
      />,
    );
    fireEvent.change(getByLabelText('Password *'), { target: { value: 'Secret1234!' } });
    expect(onPasswordChange).toHaveBeenCalledWith('Secret1234!');
    fireEvent.change(getByLabelText('Confirm Password *'), { target: { value: 'Secret12' } });
    expect(onConfirmPasswordChange).toHaveBeenCalledWith('Secret12');
    const submit = getByRole('button', { name: 'Create Password' });
    expect(submit).toBeEnabled();
    fireEvent.click(submit);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('shows "Creating..." and blocks resubmission while loading', () => {
    const { getByRole, queryByRole } = wrap(
      <NewSignupPasswordStep {...baseProps} password="Secret123!" confirmPassword="Secret123!" isLoading={true} />,
    );
    expect(getByRole('button', { name: 'Creating...' })).toBeDisabled();
    expect(queryByRole('button', { name: 'Create Password' })).toBeNull();
  });
});
