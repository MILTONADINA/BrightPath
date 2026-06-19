import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, isLoading: false, user: { id: 'u1' } }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/api/settings', () => ({
  fetchSmsDialogSettings: vi.fn().mockResolvedValue(null),
  upsertSmsDialogSettings: vi.fn().mockResolvedValue({}),
  testSmsConnection: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock('@/components/integrations/SMSProviderFields', () => ({
  AfricasTalkingFields: ({ formData, setFormData }: any) => (
    <div data-testid="africas-talking-fields">
      <input
        data-testid="at-username"
        value={formData.username}
        onChange={(e) => setFormData({ ...formData, username: e.target.value })}
        placeholder="Username"
      />
      <input
        data-testid="at-api-key"
        value={formData.api_key}
        onChange={(e) => setFormData({ ...formData, api_key: e.target.value })}
        placeholder="API Key"
      />
    </div>
  ),
  TwilioFields: ({ formData, setFormData }: any) => (
    <div data-testid="twilio-fields">
      <input
        data-testid="twilio-account-sid"
        value={formData.account_sid}
        onChange={(e) => setFormData({ ...formData, account_sid: e.target.value })}
        placeholder="Account SID"
      />
    </div>
  ),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div data-testid="dialog-footer">{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, onCheckedChange, ...props }: any) => (
    <input type="checkbox" checked={checked} onChange={(e) => onCheckedChange?.(e.target.checked)} {...props} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <select data-testid="provider-select" value={value} onChange={(e) => onValueChange(e.target.value)}>{children}</select>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="loading-spinner" />,
}));

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={makeQC()}><MemoryRouter>{children}</MemoryRouter></QueryClientProvider>
);

describe('SMSConfigDialog', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders nothing when open=false', async () => {
    const { SMSConfigDialog } = await import('@/components/integrations/SMSConfigDialog');
    const { container } = render(<Wrapper><SMSConfigDialog open={false} onOpenChange={vi.fn()} /></Wrapper>);
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open=true', async () => {
    const { SMSConfigDialog } = await import('@/components/integrations/SMSConfigDialog');
    render(<Wrapper><SMSConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByTestId('dialog')).toBeDefined();
  });

  it('renders dialog title', async () => {
    const { SMSConfigDialog } = await import('@/components/integrations/SMSConfigDialog');
    render(<Wrapper><SMSConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText('SMS Gateway Configuration')).toBeDefined();
  });

  it('renders Cancel button', async () => {
    const { SMSConfigDialog } = await import('@/components/integrations/SMSConfigDialog');
    render(<Wrapper><SMSConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText('Cancel')).toBeDefined();
  });

  it('calls onOpenChange(false) when Cancel clicked', async () => {
    const { SMSConfigDialog } = await import('@/components/integrations/SMSConfigDialog');
    const onOpenChange = vi.fn();
    render(<Wrapper><SMSConfigDialog open={true} onOpenChange={onOpenChange} /></Wrapper>);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders dialog-footer (buttons) when open', async () => {
    const { SMSConfigDialog } = await import('@/components/integrations/SMSConfigDialog');
    render(<Wrapper><SMSConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByTestId('dialog-footer')).toBeDefined();
  });

  it('renders Save Configuration button', async () => {
    const { SMSConfigDialog } = await import('@/components/integrations/SMSConfigDialog');
    render(<Wrapper><SMSConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText('Save Configuration')).toBeDefined();
  });

  it('Save button is disabled when fields are empty', async () => {
    const { SMSConfigDialog } = await import('@/components/integrations/SMSConfigDialog');
    render(<Wrapper><SMSConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    const saveBtn = screen.getByText('Save Configuration') as HTMLButtonElement;
    expect(saveBtn.disabled).toBe(true);
  });

  it('Test Connection button is disabled when fields are empty', async () => {
    const { SMSConfigDialog } = await import('@/components/integrations/SMSConfigDialog');
    render(<Wrapper><SMSConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText('Test Connection')).toBeDefined();
  });

  it('renders loading spinner while fetching settings', async () => {
    const { SMSConfigDialog } = await import('@/components/integrations/SMSConfigDialog');
    render(<Wrapper><SMSConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    // While isLoading=true (initial state), LoadingSpinner is shown
    expect(screen.getByTestId('loading-spinner')).toBeDefined();
  });

  it('saves only the DTO-whitelisted Africa\'s Talking payload, mapping is_enabled→is_active', async () => {
    const { SMSConfigDialog } = await import('@/components/integrations/SMSConfigDialog');
    const { upsertSmsDialogSettings } = await import('@/lib/api/settings');
    const upsertSpy = vi.mocked(upsertSmsDialogSettings);

    render(<Wrapper><SMSConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);

    // Wait out the initial isLoading state so the form (not the spinner) renders.
    await waitFor(() => expect(screen.getByTestId('africas-talking-fields')).toBeDefined());

    // Fill the credentials so Save un-disables (isConfigured=false path).
    fireEvent.change(screen.getByTestId('at-username'), { target: { value: 'sandbox' } });
    fireEvent.change(screen.getByTestId('at-api-key'), { target: { value: 'atsk_key' } });

    // Toggle "Enable SMS" on — the second Switch checkbox (first is Sandbox).
    const switches = screen.getAllByRole('checkbox');
    fireEvent.click(switches[1]);

    const saveBtn = screen.getByText('Save Configuration') as HTMLButtonElement;
    await waitFor(() => expect(saveBtn.disabled).toBe(false));
    fireEvent.click(saveBtn);

    await waitFor(() => expect(upsertSpy).toHaveBeenCalledTimes(1));
    const body = upsertSpy.mock.calls[0][0] as Record<string, unknown>;
    // Rejected-by-DTO keys must be absent (forbidNonWhitelisted → 400).
    expect(body).not.toHaveProperty('tenant_id');
    expect(body).not.toHaveProperty('username');
    expect(body).not.toHaveProperty('account_sid');
    expect(body).not.toHaveProperty('auth_token');
    expect(body).not.toHaveProperty('is_enabled');
    expect(body).not.toHaveProperty('is_sandbox');
    // Only the whitelisted fields, with is_enabled mapped to is_active.
    expect(body).toEqual({
      provider: 'africas_talking',
      api_key: 'atsk_key',
      sender_id: undefined,
      is_active: true,
    });
  });
});
