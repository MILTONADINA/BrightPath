import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const fetchDunningSettings = vi.fn();
const saveDunningSettings = vi.fn();
vi.mock('@/lib/api/tenant', () => ({
  fetchDunningSettings: (...a: unknown[]) => fetchDunningSettings(...a),
  saveDunningSettings: (...a: unknown[]) => saveDunningSettings(...a),
}));

const toastSuccess = vi.fn();
const toastError = vi.fn();
vi.mock('sonner', () => ({
  toast: { success: (m: string) => toastSuccess(m), error: (m: string) => toastError(m) },
}));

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

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  // Render a real <input> so fireEvent.change exercises the bound onChange
  // (a div has no value setter). The component sets id/min/max/value/onChange.
  Input: (props: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ children, ...props }: any) => <div data-testid="switch" {...props}>{children}</div>
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: ({ children, ...props }: any) => <div data-testid="separator" {...props}>{children}</div>
}));

import { DunningManagementCard } from '@/components/owner/billing/DunningManagementCard';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
  );
};

const SETTINGS = {
  enabled: true,
  firstReminderDays: 5,
  secondReminderDays: 12,
  finalNoticeDays: 18,
  autoSuspendDays: 28,
  emailEnabled: true,
  smsEnabled: false,
  inAppEnabled: true,
};

describe('DunningManagementCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchDunningSettings.mockResolvedValue(SETTINGS);
    saveDunningSettings.mockResolvedValue(SETTINGS);
  });

  it('fills each reminder-day input with the fetched persisted settings', async () => {
    const { container } = wrap(<DunningManagementCard />);
    await waitFor(() =>
      expect((container.querySelector('#auto-suspend') as HTMLInputElement | null)?.value).toBe('28'),
    );
    expect((container.querySelector('#first-reminder') as HTMLInputElement).value).toBe('5');
    expect((container.querySelector('#second-reminder') as HTMLInputElement).value).toBe('12');
    expect((container.querySelector('#final-notice') as HTMLInputElement).value).toBe('18');
    expect(fetchDunningSettings).toHaveBeenCalledTimes(1);
    expect(saveDunningSettings).not.toHaveBeenCalled();
  });

  it('loads persisted settings on mount', async () => {
    wrap(<DunningManagementCard />);
    await waitFor(() => expect(fetchDunningSettings).toHaveBeenCalled());
  });

  it('persists via the API and toasts only on success', async () => {
    const { getAllByTestId, container } = wrap(<DunningManagementCard />);
    await waitFor(() => expect(fetchDunningSettings).toHaveBeenCalled());
    // Wait for the loaded settings to populate the form (effect commit). The
    // Input mock renders a div carrying the bound value as an attribute.
    await waitFor(() =>
      expect(container.querySelector('[value="28"]')).toBeTruthy(),
    );

    const saveButton = getAllByTestId('button').slice(-1)[0];
    fireEvent.click(saveButton);

    await waitFor(() => expect(saveDunningSettings).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith('Dunning settings saved'),
    );
    expect(saveDunningSettings).toHaveBeenCalledWith(
      expect.objectContaining({ autoSuspendDays: 28, secondReminderDays: 12 }),
    );
  });

  it('renders the day inputs with min=1 max=365 bounds', async () => {
    const { container } = wrap(<DunningManagementCard />);
    await waitFor(() => expect(container.querySelector('#first-reminder')).toBeTruthy());
    const first = container.querySelector('#first-reminder');
    expect(first?.getAttribute('min')).toBe('1');
    expect(first?.getAttribute('max')).toBe('365');
    ['#second-reminder', '#final-notice', '#auto-suspend'].forEach((sel) => {
      const el = container.querySelector(sel);
      expect(el?.getAttribute('min')).toBe('1');
      expect(el?.getAttribute('max')).toBe('365');
    });
  });

  it('clamps a cleared (0) day field up to 1 before sending to the @Min(1) DTO', async () => {
    const { getAllByTestId, container } = wrap(<DunningManagementCard />);
    await waitFor(() => expect(fetchDunningSettings).toHaveBeenCalled());
    await waitFor(() =>
      expect(container.querySelector('[value="5"]')).toBeTruthy(),
    );

    // Clear the first-reminder field -> parseInt('') || 0 -> 0 in state.
    const firstInput = container.querySelector(
      '#first-reminder',
    ) as HTMLInputElement;
    fireEvent.change(firstInput, { target: { value: '' } });

    fireEvent.click(getAllByTestId('button').slice(-1)[0]);

    await waitFor(() => expect(saveDunningSettings).toHaveBeenCalledTimes(1));
    expect(saveDunningSettings).toHaveBeenCalledWith(
      expect.objectContaining({ firstReminderDays: 1 }),
    );
  });

  it('clamps an out-of-range day field down to 365 before sending', async () => {
    const { getAllByTestId, container } = wrap(<DunningManagementCard />);
    await waitFor(() => expect(fetchDunningSettings).toHaveBeenCalled());
    await waitFor(() =>
      expect(container.querySelector('[value="28"]')).toBeTruthy(),
    );

    const autoSuspend = container.querySelector(
      '#auto-suspend',
    ) as HTMLInputElement;
    fireEvent.change(autoSuspend, { target: { value: '9999' } });

    fireEvent.click(getAllByTestId('button').slice(-1)[0]);

    await waitFor(() => expect(saveDunningSettings).toHaveBeenCalledTimes(1));
    expect(saveDunningSettings).toHaveBeenCalledWith(
      expect.objectContaining({ autoSuspendDays: 365 }),
    );
  });

  it('surfaces an error toast when the save fails', async () => {
    saveDunningSettings.mockRejectedValueOnce(new Error('boom'));
    const { getAllByTestId, container } = wrap(<DunningManagementCard />);
    await waitFor(() => expect(container.querySelector('#first-reminder')).toBeTruthy());

    fireEvent.click(getAllByTestId('button').slice(-1)[0]);

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('boom'));
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('does not expose default settings or an enabled save after a failed read', async () => {
    fetchDunningSettings.mockRejectedValueOnce(new Error('offline'));
    const { findByText, queryByText, getAllByTestId } = wrap(<DunningManagementCard />);

    expect(await findByText(/Saved settings have not been replaced by defaults/)).toBeTruthy();
    expect(queryByText('First Reminder (days after due)')).toBeNull();
    const saveButton = getAllByTestId('button').slice(-1)[0];
    expect(saveButton.getAttribute('disabled')).not.toBeNull();
  });
});
