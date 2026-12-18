import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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
const diagnosticProps = {
  enforcementNotes: ['No endpoint accepts API keys'],
};

describe('IntegrationsApiKeys — ApiKeysCard', () => {
  it('says no production or test record is stored when the key list is empty', () => {
    const { getByText, queryByTestId } = wrap(
      <ApiKeysCard {...diagnosticProps} apiKeys={[]} isLoading={false} />
    );
    expect(getByText('No stored production record')).toBeInTheDocument();
    expect(getByText('No stored test record')).toBeInTheDocument();
    expect(queryByTestId('loadingspinner')).toBeNull();
  });

  it('shows loading spinner when loading', () => {
    const { getByTestId } = wrap(
      <ApiKeysCard {...diagnosticProps} apiKeys={undefined} isLoading={true} />
    );
    expect(getByTestId('loadingspinner')).toBeTruthy();
  });

  it('shows API Keys heading', () => {
    const { getByText } = wrap(
      <ApiKeysCard {...diagnosticProps} apiKeys={mockApiKeys} isLoading={false} />
    );
    expect(getByText('API Keys')).toBeTruthy();
  });

  it('shows Production and Test key rows', () => {
    const { getByText } = wrap(
      <ApiKeysCard {...diagnosticProps} apiKeys={mockApiKeys} isLoading={false} />
    );
    expect(getByText('Production API Key')).toBeTruthy();
    expect(getByText('Test API Key')).toBeTruthy();
  });

  it('discloses non-enforcement and exposes no regeneration control', () => {
    wrap(
      <ApiKeysCard {...diagnosticProps} apiKeys={mockApiKeys} isLoading={false} />
    );

    expect(screen.getByText('API-key authentication is not available')).toBeInTheDocument();
    expect(screen.getAllByText('Read only')).toHaveLength(2);
    expect(screen.queryByText('Regenerate')).not.toBeInTheDocument();
    expect(screen.queryByText('Regenerating...')).not.toBeInTheDocument();
    expect(screen.queryByText('Active')).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Review and revoke stored records' }),
    ).toHaveAttribute('href', '/admin/api-keys');
  });
});
