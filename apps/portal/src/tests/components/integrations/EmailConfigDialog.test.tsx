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
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    isLoading: false,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/api/settings', () => ({
  fetchEmailSettings: vi.fn().mockResolvedValue(null),
  upsertEmailSettings: vi.fn().mockResolvedValue({}),
  testEmailConnection: vi.fn().mockResolvedValue({ success: true, message: 'Connection successful' }),
}));

// Mock SmtpFormFields — the source imports it as a relative sibling
vi.mock('@/components/integrations/SmtpFormFields', () => ({
  SmtpFormFields: ({ formData, onChange }: any) => (
    <div data-testid="smtp-form-fields">
      <input
        data-testid="smtp-host-input"
        value={formData.smtp_host}
        onChange={(e) => onChange({ ...formData, smtp_host: e.target.value })}
        placeholder="SMTP Host"
      />
      <input
        data-testid="smtp-username-input"
        value={formData.smtp_username}
        onChange={(e) => onChange({ ...formData, smtp_username: e.target.value })}
        placeholder="SMTP Username"
      />
      <input
        data-testid="smtp-password-input"
        value={formData.smtp_password}
        onChange={(e) => onChange({ ...formData, smtp_password: e.target.value })}
        placeholder="SMTP Password"
      />
      <input
        data-testid="from-email-input"
        value={formData.from_email}
        onChange={(e) => onChange({ ...formData, from_email: e.target.value })}
        placeholder="From Email"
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
  Button: ({ children, onClick, disabled, variant }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant}>{children}</button>
  ),
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="loading-spinner" />,
}));

vi.mock('@/components/integrations/SmtpFormFields', () => ({
  SmtpFormFields: ({ formData, onChange }: any) => (
    <div data-testid="smtp-form-fields">
      <input
        data-testid="smtp-host-input"
        value={formData.smtp_host}
        onChange={(e) => onChange({ ...formData, smtp_host: e.target.value })}
        placeholder="SMTP Host"
      />
      <input
        data-testid="smtp-username-input"
        value={formData.smtp_username}
        onChange={(e) => onChange({ ...formData, smtp_username: e.target.value })}
        placeholder="SMTP Username"
      />
      <input
        data-testid="smtp-password-input"
        value={formData.smtp_password}
        onChange={(e) => onChange({ ...formData, smtp_password: e.target.value })}
        placeholder="SMTP Password"
      />
      <input
        data-testid="from-email-input"
        value={formData.from_email}
        onChange={(e) => onChange({ ...formData, from_email: e.target.value })}
        placeholder="From Email"
      />
    </div>
  ),
}));

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);

describe('EmailConfigDialog', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders nothing when open=false', async () => {
    const { EmailConfigDialog } = await import('@/components/integrations/EmailConfigDialog');
    const { container } = render(
      <Wrapper>
        <EmailConfigDialog open={false} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open=true', async () => {
    const { EmailConfigDialog } = await import('@/components/integrations/EmailConfigDialog');
    render(
      <Wrapper>
        <EmailConfigDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    expect(screen.getByTestId('dialog')).toBeDefined();
    expect(screen.getByText('Email Service Configuration')).toBeDefined();
  });

  it('renders SMTP description', async () => {
    const { EmailConfigDialog } = await import('@/components/integrations/EmailConfigDialog');
    render(
      <Wrapper>
        <EmailConfigDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    expect(screen.getByText(/configure SMTP settings/i)).toBeDefined();
  });

  it('renders SmtpFormFields component after query resolves', async () => {
    const { EmailConfigDialog } = await import('@/components/integrations/EmailConfigDialog');
    render(
      <Wrapper>
        <EmailConfigDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    // Wait for loading state to resolve and SmtpFormFields to appear
    await waitFor(() => {
      expect(screen.getByTestId('smtp-form-fields')).toBeDefined();
    }, { timeout: 3000 });
  });

  it('renders Cancel, Test Connection, and Save Configuration buttons', async () => {
    const { EmailConfigDialog } = await import('@/components/integrations/EmailConfigDialog');
    render(
      <Wrapper>
        <EmailConfigDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    expect(screen.getByText('Cancel')).toBeDefined();
    expect(screen.getByText('Test Connection')).toBeDefined();
    expect(screen.getByText('Save Configuration')).toBeDefined();
  });

  it('calls onOpenChange(false) when Cancel clicked', async () => {
    const { EmailConfigDialog } = await import('@/components/integrations/EmailConfigDialog');
    const onOpenChange = vi.fn();
    render(
      <Wrapper>
        <EmailConfigDialog open={true} onOpenChange={onOpenChange} />
      </Wrapper>
    );
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('Test Connection button disabled when required fields empty', async () => {
    const { EmailConfigDialog } = await import('@/components/integrations/EmailConfigDialog');
    render(
      <Wrapper>
        <EmailConfigDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    const testBtn = screen.getByText('Test Connection');
    expect((testBtn as HTMLButtonElement).disabled).toBe(true);
  });

  it('Save Configuration button disabled when required fields empty', async () => {
    const { EmailConfigDialog } = await import('@/components/integrations/EmailConfigDialog');
    render(
      <Wrapper>
        <EmailConfigDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    const saveBtn = screen.getByText('Save Configuration');
    expect((saveBtn as HTMLButtonElement).disabled).toBe(true);
  });

  it('enables Test Connection and Save when required SMTP fields are filled', async () => {
    const { EmailConfigDialog } = await import('@/components/integrations/EmailConfigDialog');
    render(
      <Wrapper>
        <EmailConfigDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    // Wait for the query to resolve and SmtpFormFields to render
    await waitFor(() => {
      expect(screen.getByTestId('smtp-form-fields')).toBeDefined();
    }, { timeout: 3000 });

    fireEvent.change(screen.getByTestId('smtp-host-input'), { target: { value: 'smtp.gmail.com' } });
    fireEvent.change(screen.getByTestId('smtp-username-input'), { target: { value: 'user@example.com' } });
    fireEvent.change(screen.getByTestId('smtp-password-input'), { target: { value: 'secret123' } });
    fireEvent.change(screen.getByTestId('from-email-input'), { target: { value: 'noreply@school.edu' } });
    const testBtn = screen.getByText('Test Connection');
    const saveBtn = screen.getByText('Save Configuration');
    expect((testBtn as HTMLButtonElement).disabled).toBe(false);
    expect((saveBtn as HTMLButtonElement).disabled).toBe(false);
  });
});
