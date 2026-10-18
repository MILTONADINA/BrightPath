import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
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

const toastSpy = vi.fn();
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: toastSpy }) }));

const fetchSmsSettings = vi.fn();
const upsertSmsSettings = vi.fn();
const fetchWhatsappSettings = vi.fn();
const upsertWhatsappSettings = vi.fn();
vi.mock('@/lib/api/settings', () => ({
  fetchSmsSettings: () => fetchSmsSettings(),
  upsertSmsSettings: (p: unknown) => upsertSmsSettings(p),
  fetchWhatsappSettings: () => fetchWhatsappSettings(),
  upsertWhatsappSettings: (p: unknown) => upsertWhatsappSettings(p),
  EMAIL_INTEGRATION_AVAILABLE: false,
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
  CardDescription: ({ children, ...props }: any) => (
    <div data-testid="carddescription" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button data-testid="save-button" onClick={onClick} disabled={disabled} {...props}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ children, ...props }: any) => (
    <div data-testid="switch" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => (
    <span data-testid="badge" {...props}>
      {children}
    </span>
  ),
}));

import { NotificationChannels } from '@/components/settings/NotificationChannels';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('NotificationChannels', () => {
  beforeEach(() => {
    toastSpy.mockClear();
    fetchSmsSettings.mockReset().mockResolvedValue(null);
    fetchWhatsappSettings.mockReset().mockResolvedValue(null);
    upsertSmsSettings.mockReset().mockResolvedValue({});
    upsertWhatsappSettings.mockReset().mockResolvedValue({});
  });

  it('renders NotificationChannels without crashing', () => {
    const { container } = wrap(<NotificationChannels />);
    expect(container).toBeTruthy();
  });

  it('gates email and push channels behind a not-yet-available state', () => {
    const { getByTestId } = wrap(<NotificationChannels />);
    expect(getByTestId('email-unavailable').textContent).toMatch(/not yet available/i);
    expect(getByTestId('push-unavailable').textContent).toMatch(/not yet available/i);
  });

  it('persists SMS and WhatsApp via real upsert mutations on save', async () => {
    const { getByTestId } = wrap(<NotificationChannels />);
    await waitFor(() => expect(getByTestId('save-button')).not.toBeDisabled());
    getByTestId('save-button').click();
    await waitFor(() => expect(upsertSmsSettings).toHaveBeenCalledTimes(1));
    expect(upsertWhatsappSettings).toHaveBeenCalledTimes(1);
    // Empty key inputs must NOT be sent (preserve-on-empty) so stored secrets survive.
    expect(upsertSmsSettings.mock.calls[0][0]).not.toHaveProperty('api_key');
    expect(upsertWhatsappSettings.mock.calls[0][0]).not.toHaveProperty('api_key');
    await waitFor(() =>
      expect(toastSpy).toHaveBeenCalledWith(expect.objectContaining({ title: 'Settings saved' }))
    );
  });

  it('shows an error toast when the save mutation fails', async () => {
    upsertSmsSettings.mockRejectedValue(new Error('boom'));
    const { getByTestId } = wrap(<NotificationChannels />);
    await waitFor(() => expect(getByTestId('save-button')).not.toBeDisabled());
    getByTestId('save-button').click();
    await waitFor(() =>
      expect(toastSpy).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Save failed', variant: 'destructive' })
      )
    );
  });

  it('renders a retryable failure and never enables save when either read rejects', async () => {
    fetchSmsSettings.mockRejectedValueOnce(new Error('offline'));
    wrap(<NotificationChannels />);
    expect(await screen.findByText('Notification channel settings unavailable')).toBeTruthy();
    expect(screen.queryByText('Settings saved')).toBeNull();
    expect(upsertSmsSettings).not.toHaveBeenCalled();
    expect(upsertWhatsappSettings).not.toHaveBeenCalled();
  });
});
