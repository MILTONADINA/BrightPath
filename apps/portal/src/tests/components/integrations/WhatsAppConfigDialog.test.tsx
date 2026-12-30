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
  fetchWhatsappDialogSettings: vi.fn().mockResolvedValue(null),
  upsertWhatsappDialogSettings: vi.fn().mockResolvedValue({}),
  testWhatsappConnection: vi.fn().mockResolvedValue({ success: true }),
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

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, id, type, required, ...props }: any) => (
    <input
      data-testid={`input-${id}`}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      id={id}
      type={type || 'text'}
      required={required}
      {...props}
    />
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

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="loading-spinner" />,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ error, retry }: { error: Error; retry: () => void }) => (
    <button data-testid="whatsapp-read-error" onClick={retry}>{error.message}</button>
  ),
}));

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={makeQC()}><MemoryRouter>{children}</MemoryRouter></QueryClientProvider>
);

describe('WhatsAppConfigDialog', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders nothing when open=false', async () => {
    const { WhatsAppConfigDialog } = await import('@/components/integrations/WhatsAppConfigDialog');
    const { container } = render(<Wrapper><WhatsAppConfigDialog open={false} onOpenChange={vi.fn()} /></Wrapper>);
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open=true', async () => {
    const { WhatsAppConfigDialog } = await import('@/components/integrations/WhatsAppConfigDialog');
    render(<Wrapper><WhatsAppConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByTestId('dialog')).toBeDefined();
  });

  it('renders WhatsApp dialog title', async () => {
    const { WhatsAppConfigDialog } = await import('@/components/integrations/WhatsAppConfigDialog');
    render(<Wrapper><WhatsAppConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText('WhatsApp Business Configuration')).toBeDefined();
  });

  it('renders Cancel button', async () => {
    const { WhatsAppConfigDialog } = await import('@/components/integrations/WhatsAppConfigDialog');
    render(<Wrapper><WhatsAppConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText('Cancel')).toBeDefined();
  });

  it('calls onOpenChange(false) when Cancel clicked', async () => {
    const { WhatsAppConfigDialog } = await import('@/components/integrations/WhatsAppConfigDialog');
    const onOpenChange = vi.fn();
    render(<Wrapper><WhatsAppConfigDialog open={true} onOpenChange={onOpenChange} /></Wrapper>);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders loading spinner while fetching settings', async () => {
    const { WhatsAppConfigDialog } = await import('@/components/integrations/WhatsAppConfigDialog');
    render(<Wrapper><WhatsAppConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    // isLoading=true initially — content area shows spinner
    expect(screen.getByTestId('loading-spinner')).toBeDefined();
  });

  it('renders a retryable error instead of editable blank settings on read failure (INV-TRUTH-001)', async () => {
    const { fetchWhatsappDialogSettings } = await import('@/lib/api/settings');
    vi.mocked(fetchWhatsappDialogSettings).mockRejectedValueOnce(new Error('settings unavailable'));
    const { WhatsAppConfigDialog } = await import('@/components/integrations/WhatsAppConfigDialog');
    render(<Wrapper><WhatsAppConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(await screen.findByTestId('whatsapp-read-error')).toHaveTextContent('settings unavailable');
    fireEvent.click(screen.getByTestId('whatsapp-read-error'));
    await waitFor(() => expect(fetchWhatsappDialogSettings).toHaveBeenCalledTimes(2));
  });

  it('renders WhatsApp description text', async () => {
    const { WhatsAppConfigDialog } = await import('@/components/integrations/WhatsAppConfigDialog');
    render(<Wrapper><WhatsAppConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText(/WhatsApp Business API/i)).toBeDefined();
  });

  it('renders dialog-footer when open', async () => {
    const { WhatsAppConfigDialog } = await import('@/components/integrations/WhatsAppConfigDialog');
    render(<Wrapper><WhatsAppConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByTestId('dialog-footer')).toBeDefined();
  });

  it('Save Configuration button is disabled when required fields empty', async () => {
    const { WhatsAppConfigDialog } = await import('@/components/integrations/WhatsAppConfigDialog');
    render(<Wrapper><WhatsAppConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    const saveBtn = screen.getByText('Save Configuration') as HTMLButtonElement;
    expect(saveBtn.disabled).toBe(true);
  });

  it('Test Connection button is disabled when required fields empty', async () => {
    const { WhatsAppConfigDialog } = await import('@/components/integrations/WhatsAppConfigDialog');
    render(<Wrapper><WhatsAppConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    const testBtn = screen.getByText('Test Connection') as HTMLButtonElement;
    expect(testBtn.disabled).toBe(true);
  });

  it('saves only UpsertWhatsappSettingsDto fields (access_token→api_key, no tenant_id)', async () => {
    const settingsApi = await import('@/lib/api/settings');
    const { WhatsAppConfigDialog } = await import('@/components/integrations/WhatsAppConfigDialog');
    render(<Wrapper><WhatsAppConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);

    // Inputs render only after the settings query resolves (spinner shows first).
    fireEvent.change(await screen.findByTestId('input-phone_number_id'), { target: { value: '12345' } });
    fireEvent.change(screen.getByTestId('input-business_account_id'), { target: { value: 'biz-1' } });
    fireEvent.change(screen.getByTestId('input-access_token'), { target: { value: 'tok-secret' } });

    fireEvent.click(screen.getByText('Save Configuration'));

    await vi.waitFor(() =>
      expect(settingsApi.upsertWhatsappDialogSettings).toHaveBeenCalledWith({
        phone_number_id: '12345',
        business_account_id: 'biz-1',
        api_key: 'tok-secret',
        is_active: false,
      }),
    );
    const payload = (settingsApi.upsertWhatsappDialogSettings as ReturnType<typeof vi.fn>).mock
      .calls[0][0] as Record<string, unknown>;
    expect(payload).not.toHaveProperty('tenant_id');
    expect(payload).not.toHaveProperty('is_enabled');
    expect(payload).not.toHaveProperty('is_sandbox');
    expect(payload).not.toHaveProperty('access_token');
    expect(payload).not.toHaveProperty('webhook_verify_token');
  });

  it('does not present deployment-managed webhook and environment values as saved tenant controls', async () => {
    const { WhatsAppConfigDialog } = await import('@/components/integrations/WhatsAppConfigDialog');
    render(<Wrapper><WhatsAppConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);

    expect(await screen.findByText(/deployment-managed/i)).toBeInTheDocument();
    expect(screen.queryByLabelText('Webhook Verify Token')).not.toBeInTheDocument();
    expect(screen.queryByText('Sandbox Mode')).not.toBeInTheDocument();
  });

  it('shows no Edge Function callback URL to paste into the Meta console (O-55-6)', async () => {
    const { WhatsAppConfigDialog } = await import('@/components/integrations/WhatsAppConfigDialog');
    render(<Wrapper><WhatsAppConfigDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);

    expect(await screen.findByText(/no callback URL is issued/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox'));
    const text = screen.getByTestId('dialog').textContent ?? '';
    expect(text).not.toMatch(/functions\/v1|whatsapp-webhook/);
    expect(text).not.toMatch(/configure (the )?webhook URL/i);
  });
});
