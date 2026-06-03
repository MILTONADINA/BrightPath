import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => true }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/lib/api/financial', () => ({
  createBankAccountManual: vi.fn().mockResolvedValue({ id: 'acc-new' }),
}));

vi.mock('@/lib/services/edgeFunctionService', () => ({
  invokeEdgeFunction: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant}>{children}</button>
  ),
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, value, onValueChange }: any) => (
    <div data-testid="tabs" data-value={value}>
      {children}
    </div>
  ),
  TabsList: ({ children }: any) => <div data-testid="tabs-list">{children}</div>,
  TabsTrigger: ({ children, value }: any) => (
    <button data-testid={`tab-${value}`}>{children}</button>
  ),
}));

vi.mock('@/components/finance/OAuthTabContent', () => ({
  OAuthTabContent: ({ oauthProvider, setOauthProvider }: any) => (
    <div data-testid="oauth-tab">OAuth Tab: {oauthProvider}</div>
  ),
}));

vi.mock('@/components/finance/ManualEntryTabContent', () => ({
  ManualEntryTabContent: ({ formData, setFormData }: any) => (
    <div data-testid="manual-tab">Manual Tab</div>
  ),
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
  CircularProgress: () => <span data-testid="spinner" />,
}));

vi.mock('@mui/icons-material/Business', () => ({ default: () => <span data-testid="business-icon" /> }));
vi.mock('@mui/icons-material/CircularProgress', () => ({ default: () => <span data-testid="progress-icon" /> }));
vi.mock('@mui/icons-material/OpenInNew', () => ({ default: () => <span data-testid="open-icon" /> }));

import { ConnectBankAccountDialog } from '@/components/finance/ConnectBankAccountDialog';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('ConnectBankAccountDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing when open', () => {
    const { container } = wrap(
      <ConnectBankAccountDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('does not render when closed', () => {
    wrap(<ConnectBankAccountDialog open={false} onOpenChange={vi.fn()} />);
    expect(screen.queryByTestId('dialog')).not.toBeInTheDocument();
  });

  it('shows Connect Bank Account title', () => {
    wrap(<ConnectBankAccountDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Connect Bank Account')).toBeInTheDocument();
  });

  it('shows OAuth or manual description', () => {
    wrap(<ConnectBankAccountDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText(/OAuth or add it manually/i)).toBeInTheDocument();
  });

  it('shows tabs component', () => {
    wrap(<ConnectBankAccountDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('tabs')).toBeInTheDocument();
  });

  it('shows OAuth Connection tab', () => {
    wrap(<ConnectBankAccountDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('tab-oauth')).toBeInTheDocument();
  });

  it('shows Manual Entry tab', () => {
    wrap(<ConnectBankAccountDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('tab-manual')).toBeInTheDocument();
  });

  it('shows OAuthTabContent', () => {
    wrap(<ConnectBankAccountDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('oauth-tab')).toBeInTheDocument();
  });

  it('shows ManualEntryTabContent', () => {
    wrap(<ConnectBankAccountDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('manual-tab')).toBeInTheDocument();
  });

  it('shows Cancel button', () => {
    wrap(<ConnectBankAccountDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('calls onOpenChange(false) when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<ConnectBankAccountDialog open={true} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows Connect via Plaid button by default', () => {
    wrap(<ConnectBankAccountDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText(/Connect via Plaid/i)).toBeInTheDocument();
  });

  it('renders tab list', () => {
    wrap(<ConnectBankAccountDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('tabs-list')).toBeInTheDocument();
  });
});
