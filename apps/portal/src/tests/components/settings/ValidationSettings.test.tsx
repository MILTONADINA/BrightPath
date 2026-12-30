import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
    useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

const validationFx = vi.hoisted(() => ({
  state: { value: {} as any },
  update: vi.fn(),
  refetch: vi.fn(),
}));
vi.mock('@/hooks/useValidation', () => ({
  useValidationRules: () => validationFx.state.value,
  useUpdateValidationRules: () => validationFx.update,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => (
    <div data-testid="card" {...props}>
      {children}
    </div>
  ),
  CardContent: ({ children, ...props }: any) => (
    <div data-testid="cardcontent" {...props}>
      {children}
    </div>
  ),
  CardDescription: ({ children, ...props }: any) => (
    <div data-testid="carddescription" {...props}>
      {children}
    </div>
  ),
  CardHeader: ({ children, ...props }: any) => (
    <div data-testid="cardheader" {...props}>
      {children}
    </div>
  ),
  CardTitle: ({ children, ...props }: any) => (
    <div data-testid="cardtitle" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => (
    <div data-testid="label" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => (
    <div data-testid="input" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ children, ...props }: any) => (
    <div data-testid="switch" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => (
    <div data-testid="button" {...props}>
      {children}
    </div>
  ),
}));

import { ValidationSettings } from '@/components/settings/ValidationSettings';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('ValidationSettings', () => {
  beforeEach(() => {
    validationFx.update.mockReset().mockResolvedValue(undefined);
    validationFx.refetch.mockReset();
    validationFx.state.value = {
      data: undefined,
      isLoading: true,
      error: null,
      refetch: validationFx.refetch,
    };
  });

  it('shows only a progress indicator, and no save control, while rules load', () => {
    wrap(<ValidationSettings />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /save/i })).toBeNull();
  });

  it('preserves unedited whole-document fields when saving', async () => {
    validationFx.state.value = {
      data: {
        password_rules: {
          min_length: 12,
          require_uppercase: true,
          require_number: true,
          require_symbol: true,
          label: 'Password',
        },
        custom_policy: { retained: true },
      },
      isLoading: false,
      error: null,
      refetch: validationFx.refetch,
    };
    wrap(<ValidationSettings />);
    fireEvent.click(screen.getByText('Save Settings'));
    await waitFor(() =>
      expect(validationFx.update).toHaveBeenCalledWith(
        expect.objectContaining({ custom_policy: { retained: true } })
      )
    );
  });

  it('renders a retryable read error and no save control', () => {
    validationFx.state.value = {
      data: undefined,
      isLoading: false,
      error: new Error('offline'),
      refetch: validationFx.refetch,
    };
    wrap(<ValidationSettings />);
    expect(screen.getByText('Validation rules unavailable')).toBeTruthy();
    expect(screen.queryByText('Save Settings')).toBeNull();
  });
});
