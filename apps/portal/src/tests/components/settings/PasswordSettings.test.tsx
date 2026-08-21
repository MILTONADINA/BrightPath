import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const fx = vi.hoisted(() => ({
  changePassword: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock('@/lib/services/authService', () => ({ changePassword: fx.changePassword }));
vi.mock('sonner', () => ({
  toast: { error: fx.toastError, success: fx.toastSuccess },
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, sx: _sx, ...props }: any) => <button {...props}>{children}</button>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ sx: _sx, ...props }: any) => <input {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, sx: _sx, ...props }: any) => <label {...props}>{children}</label>
}));

import { PasswordSettings } from '@/components/settings/PasswordSettings';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PasswordSettings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fx.changePassword.mockResolvedValue({});
  });

  it('renders PasswordSettings without crashing', () => {
    const { container } = wrap(<PasswordSettings />);
    expect(container).toBeTruthy();
  });

  it('requires the current password before submitting a change', () => {
    wrap(<PasswordSettings />);
    fireEvent.change(screen.getByLabelText('New Password'), {
      target: { value: 'NewPassword123!' },
    });
    fireEvent.change(screen.getByLabelText('Confirm New Password'), {
      target: { value: 'NewPassword123!' },
    });

    fireEvent.click(screen.getByRole('button', { name: /change password/i }));

    expect(fx.changePassword).not.toHaveBeenCalled();
    expect(fx.toastError).toHaveBeenCalledWith('Current password is required');
  });

  it('passes the current credential to the protected password-change service', async () => {
    wrap(<PasswordSettings />);
    fireEvent.change(screen.getByLabelText('Current Password'), {
      target: { value: 'CurrentPassword123!' },
    });
    fireEvent.change(screen.getByLabelText('New Password'), {
      target: { value: 'NewPassword123!' },
    });
    fireEvent.change(screen.getByLabelText('Confirm New Password'), {
      target: { value: 'NewPassword123!' },
    });

    fireEvent.click(screen.getByRole('button', { name: /change password/i }));

    await waitFor(() => expect(fx.changePassword).toHaveBeenCalledWith(
      'CurrentPassword123!',
      'NewPassword123!',
    ));
    expect(fx.toastSuccess).toHaveBeenCalledWith('Password changed successfully');
  });
});
