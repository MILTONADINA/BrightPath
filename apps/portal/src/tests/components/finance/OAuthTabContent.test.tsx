import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/tabs', () => ({
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabs-content" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange, value }: any) => (
    <div data-testid="select">
      <select value={value} onChange={e => onValueChange?.(e.target.value)}>{children}</select>
    </div>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div data-testid="alert">{children}</div>,
  AlertDescription: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@mui/icons-material/CheckCircle', () => ({ default: () => <svg /> }));
vi.mock('@mui/icons-material/Error', () => ({ default: () => <svg /> }));
vi.mock('@mui/icons-material/OpenInNew', () => ({ default: () => <svg /> }));

import { OAuthTabContent } from '@/components/finance/OAuthTabContent';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('OAuthTabContent', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<OAuthTabContent oauthProvider="plaid" setOauthProvider={vi.fn()} />);
    expect(container).toBeTruthy();
  });

  it('shows security alert', () => {
    wrap(<OAuthTabContent oauthProvider="plaid" setOauthProvider={vi.fn()} />);
    const alerts = screen.getAllByTestId('alert');
    expect(alerts.length).toBeGreaterThan(0);
  });

  it('shows Plaid features alert when plaid is selected', () => {
    wrap(<OAuthTabContent oauthProvider="plaid" setOauthProvider={vi.fn()} />);
    expect(screen.getByText(/Plaid Features:/)).toBeTruthy();
  });

  it('does not show Plaid features when yodlee is selected', () => {
    wrap(<OAuthTabContent oauthProvider="yodlee" setOauthProvider={vi.fn()} />);
    expect(screen.queryByText(/Plaid Features:/)).toBeNull();
  });

  it('shows redirect notice', () => {
    wrap(<OAuthTabContent oauthProvider="plaid" setOauthProvider={vi.fn()} />);
    expect(screen.getByText(/redirected to your bank/i)).toBeTruthy();
  });

  it('shows plaid description text', () => {
    wrap(<OAuthTabContent oauthProvider="plaid" setOauthProvider={vi.fn()} />);
    expect(screen.getByText(/Plaid provides secure bank connections/)).toBeTruthy();
  });

  it('shows yodlee description text when yodlee selected', () => {
    wrap(<OAuthTabContent oauthProvider="yodlee" setOauthProvider={vi.fn()} />);
    expect(screen.getByText(/Yodlee offers comprehensive/)).toBeTruthy();
  });

  it('shows teller description text when teller selected', () => {
    wrap(<OAuthTabContent oauthProvider="teller" setOauthProvider={vi.fn()} />);
    expect(screen.getByText(/Teller provides direct bank API/)).toBeTruthy();
  });

  it('shows other description text when other selected', () => {
    wrap(<OAuthTabContent oauthProvider="other" setOauthProvider={vi.fn()} />);
    expect(screen.getByText(/Custom OAuth provider/)).toBeTruthy();
  });

  it('renders oauth provider label', () => {
    wrap(<OAuthTabContent oauthProvider="plaid" setOauthProvider={vi.fn()} />);
    expect(screen.getByText('OAuth Provider')).toBeTruthy();
  });
});
