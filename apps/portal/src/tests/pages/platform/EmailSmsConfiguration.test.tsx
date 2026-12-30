import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const toastMock = vi.fn();
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: toastMock }) }));

const testIntegrationConnection = vi.fn();
vi.mock('@/lib/api/platform', () => ({ testIntegrationConnection: (...args: any[]) => testIntegrationConnection(...args) }));

const platformSettingsCalls = vi.hoisted(() => ({ read: vi.fn(), save: vi.fn() }));
vi.mock('@/hooks/usePlatformSettings', () => ({
  usePlatformSettingsValue: (...args: unknown[]) => {
    platformSettingsCalls.read(...args);
    return { data: null, isLoading: false, error: null, refetch: vi.fn() };
  },
  useSavePlatformSettingsValue: (...args: unknown[]) => {
    platformSettingsCalls.save(...args);
    return { mutate: vi.fn(), isPending: false };
  },
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/pages/platform/EmailSettingsTab', () => ({
  EmailSettingsTab: (props: any) => (
    <div data-testid="EmailSettingsTab" data-has-save={String(typeof props.onSave === 'function')}>
      <button onClick={props.onTestEmail}>test-email</button>
    </div>
  )
}));

vi.mock('@/pages/platform/SmsSettingsTab', () => ({
  SmsSettingsTab: (props: any) => (
    <div data-testid="SmsSettingsTab">
      <button onClick={props.onTestSms}>test-sms</button>
    </div>
  )
}));

import EmailSmsConfiguration from '@/pages/platform/EmailSmsConfiguration';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('EmailSmsConfiguration', () => {
  beforeEach(() => {
    toastMock.mockClear();
    testIntegrationConnection.mockReset();
    platformSettingsCalls.read.mockClear();
    platformSettingsCalls.save.mockClear();
  });

  it('shows the Email & SMS Configuration heading with Email and SMS tabs and both settings panels', () => {
    wrap(<EmailSmsConfiguration />);
    expect(screen.getByRole('heading', { level: 1, name: 'Email & SMS Configuration' })).toBeInTheDocument();
    expect(screen.getAllByTestId('tabstrigger').map((t) => t.getAttribute('value'))).toEqual(['email', 'sms']);
    expect(screen.getByTestId('EmailSettingsTab')).toBeInTheDocument();
    expect(screen.getByTestId('SmsSettingsTab')).toBeInTheDocument();
    expect(testIntegrationConnection).not.toHaveBeenCalled();
  });

  it('calls the real email connection-probe endpoint and toasts the verified result', async () => {
    testIntegrationConnection.mockResolvedValue({ success: true, message: 'SMTP Connection Verified' });
    wrap(<EmailSmsConfiguration />);
    await userEvent.click(screen.getByText('test-email'));
    await waitFor(() => expect(testIntegrationConnection).toHaveBeenCalledWith(
      'email',
      'smtp',
      expect.objectContaining({ smtpHost: '', smtpPort: 587, smtpUsername: '' }),
    ));
    expect(toastMock).toHaveBeenCalledWith(expect.objectContaining({ title: 'Email connection verified', description: 'SMTP Connection Verified' }));
  });

  it('toasts a destructive error when the email probe reports failure (no fake success)', async () => {
    testIntegrationConnection.mockResolvedValue({ success: false, error: 'Connection failed: unable to reach SMTP server' });
    wrap(<EmailSmsConfiguration />);
    await userEvent.click(screen.getByText('test-email'));
    await waitFor(() => expect(toastMock).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Email test failed',
      description: 'Connection failed: unable to reach SMTP server',
      variant: 'destructive',
    })));
  });

  it('calls the real sms connection-probe endpoint with apiKey/username from settings', async () => {
    testIntegrationConnection.mockResolvedValue({ success: true, message: "SMS Connection Verified (Africa's Talking)" });
    wrap(<EmailSmsConfiguration />);
    await userEvent.click(screen.getByText('test-sms'));
    await waitFor(() => expect(testIntegrationConnection).toHaveBeenCalledWith(
      'sms',
      'africas_talking',
      expect.objectContaining({ apiKey: '', username: '' }),
    ));
    expect(toastMock).toHaveBeenCalledWith(expect.objectContaining({ title: 'SMS connection verified' }));
  });

  it('never reads or saves the disconnected email_settings record', () => {
    wrap(<EmailSmsConfiguration />);
    expect(screen.getByTestId('EmailSettingsTab')).toHaveAttribute('data-has-save', 'false');
    expect(platformSettingsCalls.read).not.toHaveBeenCalled();
    expect(platformSettingsCalls.save).not.toHaveBeenCalled();
  });
});
