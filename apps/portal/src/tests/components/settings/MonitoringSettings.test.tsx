import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toast } from 'sonner';
import { fetchSystemSetting, upsertSystemSetting } from '@/lib/api/settings';
import { getMyProfile } from '@/lib/api/profile';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    roles: [],
    hasRole: () => false,
    isLoading: false,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
  success: vi.fn(),
}));

vi.mock('@/lib/api/settings', () => ({
  fetchSystemSetting: vi.fn(),
  upsertSystemSetting: vi.fn(),
}));
vi.mock('@/lib/api/profile', () => ({ getMyProfile: vi.fn() }));

vi.mock('@/lib/monitoring', () => ({
  MONITORING_PROVIDERS: [
    { value: 'none', label: 'Disabled' },
    { value: 'sentry', label: 'Sentry', website: 'https://sentry.io' },
    { value: 'logrocket', label: 'LogRocket', website: 'https://logrocket.com' },
    { value: 'datadog', label: 'Datadog RUM', website: 'https://www.datadoghq.com' },
    { value: 'bugsnag', label: 'Bugsnag', website: 'https://www.bugsnag.com' },
  ],
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => (
    <div data-testid="card" {...props}>
      {children}
    </div>
  ),
  CardContent: ({ children, ...props }: any) => (
    <div data-testid="card-content" {...props}>
      {children}
    </div>
  ),
  CardHeader: ({ children, ...props }: any) => (
    <div data-testid="card-header" {...props}>
      {children}
    </div>
  ),
  CardTitle: ({ children, ...props }: any) => (
    <div data-testid="card-title" {...props}>
      {children}
    </div>
  ),
  CardDescription: ({ children, ...props }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, type, placeholder, min, max, step, ...props }: any) => (
    <input
      data-testid={`input-${id || type || 'field'}`}
      id={id}
      value={value ?? ''}
      onChange={onChange}
      type={type}
      placeholder={placeholder}
      min={min}
      max={max}
      step={step}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>
      <select
        value={value}
        onChange={(e) => onValueChange?.(e.target.value)}
        data-testid="select-native"
      >
        {children}
      </select>
    </div>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: () => null,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, onCheckedChange, ...props }: any) => (
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onCheckedChange?.(e.target.checked)}
      data-testid="switch"
      {...props}
    />
  ),
}));

import { MonitoringSettings } from '@/components/settings/MonitoringSettings';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('MonitoringSettings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getMyProfile).mockResolvedValue({ tenant_id: 't1' } as never);
    vi.mocked(fetchSystemSetting).mockResolvedValue({
      provider: 'none',
      environment: 'production',
      enablePerformance: true,
      enableSession: false,
      sampleRate: 0.1,
    } as never);
    vi.mocked(upsertSystemSetting).mockResolvedValue(undefined as never);
  });

  it('renders the card', () => {
    wrap(<MonitoringSettings />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Error Tracking & Monitoring title', () => {
    wrap(<MonitoringSettings />);
    expect(screen.getByText('Error Tracking & Monitoring')).toBeTruthy();
  });

  it('shows card description', () => {
    wrap(<MonitoringSettings />);
    expect(screen.getByText(/Configure error tracking/i)).toBeTruthy();
  });

  it('shows Monitoring Provider label', () => {
    wrap(<MonitoringSettings />);
    expect(screen.getByText('Monitoring Provider')).toBeTruthy();
  });

  it('renders provider select with default none', () => {
    wrap(<MonitoringSettings />);
    const select = screen.getByTestId('select');
    expect(select.getAttribute('data-value')).toBe('none');
  });

  it('shows Disabled option in select', () => {
    wrap(<MonitoringSettings />);
    expect(screen.getByText('Disabled')).toBeTruthy();
  });

  it('shows Save Monitoring Settings button', () => {
    wrap(<MonitoringSettings />);
    expect(screen.getByText('Save Monitoring Settings')).toBeTruthy();
  });

  it('shows Setup Instructions section', () => {
    wrap(<MonitoringSettings />);
    expect(screen.getByText('Setup Instructions:')).toBeTruthy();
  });

  it('shows instruction step 1', () => {
    wrap(<MonitoringSettings />);
    expect(screen.getByText(/Choose your preferred monitoring provider/)).toBeTruthy();
  });

  it('does not show DSN input when provider is none', () => {
    wrap(<MonitoringSettings />);
    expect(screen.queryByLabelText(/DSN/)).toBeNull();
  });

  it('shows DSN input when provider is sentry', () => {
    wrap(<MonitoringSettings />);
    const select = screen.getByTestId('select-native');
    fireEvent.change(select, { target: { value: 'sentry' } });
    expect(screen.getByText('DSN / API Key / Client Token')).toBeTruthy();
  });

  it('shows environment input when provider is selected', () => {
    wrap(<MonitoringSettings />);
    const select = screen.getByTestId('select-native');
    fireEvent.change(select, { target: { value: 'sentry' } });
    expect(screen.getByTestId('input-environment')).toBeTruthy();
  });

  it('shows Performance Monitoring switch when provider selected', () => {
    wrap(<MonitoringSettings />);
    const select = screen.getByTestId('select-native');
    fireEvent.change(select, { target: { value: 'sentry' } });
    expect(screen.getByText('Performance Monitoring')).toBeTruthy();
  });

  it('shows Session Replay switch when provider selected', () => {
    wrap(<MonitoringSettings />);
    const select = screen.getByTestId('select-native');
    fireEvent.change(select, { target: { value: 'sentry' } });
    expect(screen.getByText('Session Replay')).toBeTruthy();
  });

  it('shows sample rate input when provider selected', () => {
    wrap(<MonitoringSettings />);
    const select = screen.getByTestId('select-native');
    fireEvent.change(select, { target: { value: 'sentry' } });
    expect(screen.getByTestId('input-sampleRate')).toBeTruthy();
  });

  it('save button is always visible', () => {
    wrap(<MonitoringSettings />);
    const btn = screen.getByText('Save Monitoring Settings');
    expect(btn).toBeTruthy();
  });

  it('persists the monitoring config to system settings on save', async () => {
    wrap(<MonitoringSettings />);
    const select = screen.getByTestId('select-native');
    fireEvent.change(select, { target: { value: 'sentry' } });
    fireEvent.change(screen.getByTestId('input-dsn'), {
      target: { value: 'https://dsn@sentry.io/1' },
    });

    await waitFor(() => expect(screen.getByText('Save Monitoring Settings')).not.toBeDisabled());
    fireEvent.click(screen.getByText('Save Monitoring Settings'));

    await waitFor(() => {
      expect(upsertSystemSetting).toHaveBeenCalledTimes(1);
    });
    const [, key, value] = vi.mocked(upsertSystemSetting).mock.calls[0];
    expect(key).toBe('monitoring_config');
    expect(value).toMatchObject({
      provider: 'sentry',
      dsn: 'https://dsn@sentry.io/1',
    });
    expect(toast.success).toHaveBeenCalledTimes(1);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('does not report success when persistence fails', async () => {
    vi.mocked(upsertSystemSetting).mockRejectedValueOnce(new Error('boom'));
    wrap(<MonitoringSettings />);
    await waitFor(() => expect(screen.getByText('Save Monitoring Settings')).not.toBeDisabled());
    fireEvent.click(screen.getByText('Save Monitoring Settings'));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledTimes(1);
    });
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('hydrates every persisted field before allowing a save', async () => {
    vi.mocked(fetchSystemSetting).mockResolvedValueOnce({
      provider: 'sentry',
      dsn: 'stored-dsn',
      environment: 'staging',
      enablePerformance: false,
      enableSession: true,
      sampleRate: 0.25,
    } as never);
    wrap(<MonitoringSettings />);
    await waitFor(() =>
      expect(screen.getByTestId('select').getAttribute('data-value')).toBe('sentry')
    );
    expect((screen.getByTestId('input-dsn') as HTMLInputElement).value).toBe('stored-dsn');
    expect((screen.getByTestId('input-environment') as HTMLInputElement).value).toBe('staging');
    expect((screen.getByTestId('input-sampleRate') as HTMLInputElement).value).toBe('0.25');
  });

  it('shows a retryable error and blocks saving when hydration fails', async () => {
    vi.mocked(fetchSystemSetting).mockRejectedValueOnce(new Error('offline'));
    wrap(<MonitoringSettings />);
    expect(await screen.findByText('Monitoring configuration unavailable')).toBeTruthy();
    expect(upsertSystemSetting).not.toHaveBeenCalled();
  });
});
