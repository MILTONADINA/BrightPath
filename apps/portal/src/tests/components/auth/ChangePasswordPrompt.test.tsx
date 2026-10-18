import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const authService = vi.hoisted(() => ({ updatePassword: vi.fn() }));
const profileApi = vi.hoisted(() => ({ markPasswordChanged: vi.fn() }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/lib/auth/authService', () => authService);

vi.mock('@/lib/api/profile', () => profileApi);

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, sx: _sx, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/auth/PasswordInput', () => ({
  PasswordInput: ({ label, value, onChange, id }: any) => (
    <input
      id={id}
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}));

import { ChangePasswordPrompt } from '@/components/auth/ChangePasswordPrompt';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ChangePasswordPrompt', () => {
  it('renders ChangePasswordPrompt without crashing', () => {
    const { container } = wrap(<ChangePasswordPrompt onPasswordChanged={vi.fn()} />);
    expect(container).toBeTruthy();
  });

  it('uses the atomic backend flow and releases its parent gate on success', async () => {
    authService.updatePassword.mockResolvedValue(undefined);
    profileApi.markPasswordChanged.mockResolvedValue(undefined);
    const onPasswordChanged = vi.fn();
    wrap(<ChangePasswordPrompt onPasswordChanged={onPasswordChanged} />);

    fireEvent.change(screen.getByLabelText('New Password'), {
      target: { value: 'StrongPass1!' },
    });
    fireEvent.change(screen.getByLabelText('Confirm New Password'), {
      target: { value: 'StrongPass1!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Change Password' }));

    await waitFor(() => {
      expect(profileApi.markPasswordChanged).toHaveBeenCalledWith('StrongPass1!');
    });
    expect(authService.updatePassword).not.toHaveBeenCalled();
    expect(onPasswordChanged).toHaveBeenCalledTimes(1);
  });

  it('enforces the backend twelve-character minimum before submission', async () => {
    profileApi.markPasswordChanged.mockClear();
    wrap(<ChangePasswordPrompt onPasswordChanged={vi.fn()} />);

    fireEvent.change(screen.getByLabelText('New Password'), {
      target: { value: 'StrongPas1!' },
    });
    fireEvent.change(screen.getByLabelText('Confirm New Password'), {
      target: { value: 'StrongPas1!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Change Password' }));

    await Promise.resolve();
    expect(profileApi.markPasswordChanged).not.toHaveBeenCalled();
  });
});
