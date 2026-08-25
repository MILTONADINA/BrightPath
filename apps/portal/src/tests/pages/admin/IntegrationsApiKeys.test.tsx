import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div data-testid="cardcontent" {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div data-testid="cardheader" {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div data-testid="cardtitle" {...p}>{children}</div>,
  CardDescription: ({ children, ...p }: any) => <div data-testid="carddescription" {...p}>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...p }: any) => <button {...p}>{children}</button> }));
vi.mock('@/components/ui/FeatureGate', () => ({ FeatureGate: ({ children }: any) => <div data-testid="featuregate">{children}</div> }));
vi.mock('@/components/shared/LoadingSpinner', () => ({ LoadingSpinner: () => <div data-testid="loadingspinner" /> }));

import { ApiKeysCard } from '@/pages/admin/IntegrationsApiKeys';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockApiKeys = [
  { id: '1', name: 'Production API Key', key_prefix: 'pk_', is_active: true, expires_at: null },
  { id: '2', name: 'Test API Key', key_prefix: 'tk_', is_active: true, expires_at: null },
];
const unavailableProps = {
  issuanceAvailable: false,
  enforcementNotes: ['No endpoint accepts API keys'],
};

describe('IntegrationsApiKeys — ApiKeysCard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <ApiKeysCard {...unavailableProps} apiKeys={[]} isLoading={false} isRegenerating={null} onRegenerateKey={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('shows loading spinner when loading', () => {
    const { getByTestId } = wrap(
      <ApiKeysCard {...unavailableProps} apiKeys={undefined} isLoading={true} isRegenerating={null} onRegenerateKey={vi.fn()} />
    );
    expect(getByTestId('loadingspinner')).toBeTruthy();
  });

  it('shows API Keys heading', () => {
    const { getByText } = wrap(
      <ApiKeysCard {...unavailableProps} apiKeys={mockApiKeys} isLoading={false} isRegenerating={null} onRegenerateKey={vi.fn()} />
    );
    expect(getByText('API Keys')).toBeTruthy();
  });

  it('shows Production and Test key rows', () => {
    const { getByText } = wrap(
      <ApiKeysCard {...unavailableProps} apiKeys={mockApiKeys} isLoading={false} isRegenerating={null} onRegenerateKey={vi.fn()} />
    );
    expect(getByText('Production API Key')).toBeTruthy();
    expect(getByText('Test API Key')).toBeTruthy();
  });

  it('shows Regenerating... when isRegenerating matches', () => {
    const { getAllByText } = wrap(
      <ApiKeysCard apiKeys={mockApiKeys} isLoading={false} isRegenerating="production" issuanceAvailable enforcementNotes={[]} onRegenerateKey={vi.fn()} />
    );
    expect(getAllByText('Regenerating...').length).toBeGreaterThan(0);
  });

  it('discloses non-enforcement and cannot call regeneration while unavailable', () => {
    const regenerate = vi.fn();
    wrap(
      <ApiKeysCard {...unavailableProps} apiKeys={mockApiKeys} isLoading={false} isRegenerating={null} onRegenerateKey={regenerate} />
    );

    expect(screen.getByText('API-key authentication is not available')).toBeInTheDocument();
    const unavailable = screen.getAllByRole('button', { name: 'Unavailable' });
    expect(unavailable).toHaveLength(2);
    unavailable.forEach((button) => expect(button).toBeDisabled());
    fireEvent.click(unavailable[0]);
    expect(regenerate).not.toHaveBeenCalled();
    expect(screen.queryByText('Active')).not.toBeInTheDocument();
  });
});
