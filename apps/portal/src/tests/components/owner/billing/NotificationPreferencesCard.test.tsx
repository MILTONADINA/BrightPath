import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const fetchBillingNotificationPreferences = vi.fn();
const saveBillingNotificationPreferences = vi.fn();
vi.mock('@/lib/api/billing-notification-preferences', () => ({
  fetchBillingNotificationPreferences: () => fetchBillingNotificationPreferences(),
  saveBillingNotificationPreferences: (p: unknown) => saveBillingNotificationPreferences(p),
}));

const toastSuccess = vi.fn();
const toastError = vi.fn();
vi.mock('sonner', () => ({ toast: { success: (m: string) => toastSuccess(m), error: (m: string) => toastError(m) } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && /^[A-Z]/.test(key)) {
      mocked[key] = (props: any) => <svg data-testid={'icon-' + key.toLowerCase()} {...props} />;
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, onCheckedChange, ...props }: any) => (
    <input data-testid="switch" type="checkbox" checked={checked}
      onChange={(event) => onCheckedChange?.(event.target.checked)} {...props} />
  )
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

import { NotificationPreferencesCard } from '@/components/owner/billing/NotificationPreferencesCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('NotificationPreferencesCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchBillingNotificationPreferences.mockResolvedValue({ email: true, sms: false, inApp: true, feeNotifications: true });
    saveBillingNotificationPreferences.mockResolvedValue(undefined);
  });

  it('renders NotificationPreferencesCard without crashing', () => {
    const { container } = wrap(<NotificationPreferencesCard />);
    expect(container).toBeTruthy();
  });

  it('seeds initial state from the self-read endpoint on mount', async () => {
    wrap(<NotificationPreferencesCard />);
    await waitFor(() => expect(fetchBillingNotificationPreferences).toHaveBeenCalledTimes(1));
  });

  it('persists preferences via the save endpoint and toasts success', async () => {
    const { findAllByTestId } = wrap(<NotificationPreferencesCard />);
    await waitFor(() => expect(fetchBillingNotificationPreferences).toHaveBeenCalled());
    const buttons = await findAllByTestId('button');
    buttons[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await waitFor(() => expect(saveBillingNotificationPreferences).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Notification preferences saved'));
    expect(toastError).not.toHaveBeenCalled();
  });

  it('surfaces an error toast when saving fails (no fake success)', async () => {
    saveBillingNotificationPreferences.mockRejectedValueOnce(new Error('boom'));
    const { findAllByTestId } = wrap(<NotificationPreferencesCard />);
    await waitFor(() => expect(fetchBillingNotificationPreferences).toHaveBeenCalled());
    const buttons = await findAllByTestId('button');
    buttons[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('does not expose defaults or an enabled save when the self-read fails', async () => {
    fetchBillingNotificationPreferences.mockRejectedValueOnce(new Error('offline'));
    wrap(<NotificationPreferencesCard />);

    expect(await screen.findByText(/Saved settings have not been replaced by defaults/)).toBeTruthy();
    expect(screen.queryByText('Delivery Channels')).toBeNull();
    expect(screen.getByText('Save Preferences')).toHaveProperty('disabled', true);
    expect(screen.getByText('Retry')).toBeTruthy();
  });
});
