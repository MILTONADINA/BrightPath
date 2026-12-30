import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

// Mutable holder so each test can drive the hook's return value (the previous
// test only ever exercised the loading state, so the categories-render crash
// shipped to prod undetected).
const hook = vi.hoisted(() => ({
  data: null as unknown,
  isLoading: true,
  error: null as Error | null,
  refetch: vi.fn(),
}));
vi.mock('@/hooks/useNotificationPreferences', () => ({
  useNotificationPreferences: () => ({
    data: hook.data,
    isLoading: hook.isLoading,
    error: hook.error,
    refetch: hook.refetch,
  }),
  useUpdateNotificationPreferences: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry?: () => void }) => (
    <button data-testid="preferences-load-error" onClick={retry}>{title}</button>
  ),
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ children, ...props }: any) => <div data-testid="switch" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

import NotificationPreferencesPage from '@/pages/settings/NotificationPreferencesPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('NotificationPreferencesPage', () => {
  beforeEach(() => {
    hook.data = null;
    hook.isLoading = true;
    hook.error = null;
    hook.refetch.mockClear();
  });

  it('shows only a progress indicator, no header or switches, while preferences load', () => {
    const { getByRole, queryByTestId, queryAllByTestId } = wrap(<NotificationPreferencesPage />);
    expect(getByRole('progressbar')).toBeInTheDocument();
    expect(queryByTestId('pageheader')).toBeNull();
    expect(queryAllByTestId('switch')).toHaveLength(0);
    expect(queryByTestId('preferences-load-error')).toBeNull();
  });

  it('renders all categories when full preferences are returned', () => {
    hook.isLoading = false;
    hook.data = { email: true, sms: false, whatsapp: true, push: false, categories: { grades: true, fees: false, attendance: true, announcements: false } };
    const { getByText } = wrap(<NotificationPreferencesPage />);
    expect(getByText('Grades')).toBeTruthy();
    expect(getByText('Announcements')).toBeTruthy();
  });

  it('does not crash when the API omits categories (regression)', () => {
    hook.isLoading = false;
    // No `categories` key at all — previously crashed with
    // "Cannot read properties of undefined (reading 'grades')".
    hook.data = { email: true, sms: false, whatsapp: false, push: true };
    const { getByText } = wrap(<NotificationPreferencesPage />);
    // Categories fall back to defaults and still render.
    expect(getByText('Grades')).toBeTruthy();
    expect(getByText('Fees')).toBeTruthy();
  });

  it('shows a retryable error and never renders editable defaults after a read failure', () => {
    hook.isLoading = false;
    hook.error = new Error('network error');

    const { getByTestId, queryByText } = wrap(<NotificationPreferencesPage />);

    getByTestId('preferences-load-error').click();
    expect(hook.refetch).toHaveBeenCalledTimes(1);
    expect(queryByText('Save Preferences')).toBeNull();
  });
});
