import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useParentalConsent', () => ({
  useParentalConsent: () => ({ data: [], isLoading: false })
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import { ConsentHistoryCard } from '@/pages/parent/ConsentHistoryCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const consentTypes = [
  { key: 'photo', title: 'Photo Consent' },
  { key: 'data', title: 'Data Sharing' }
];

describe('ConsentHistoryCard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <ConsentHistoryCard consents={[]} isLoading={false} consentTypes={consentTypes} />
    );
    expect(container).toBeTruthy();
  });

  it('shows loading state', () => {
    const { getByText } = wrap(
      <ConsentHistoryCard consents={undefined} isLoading={true} consentTypes={consentTypes} />
    );
    expect(getByText('Loading...')).toBeTruthy();
  });

  it('shows empty state when no consents', () => {
    const { getByText } = wrap(
      <ConsentHistoryCard consents={[]} isLoading={false} consentTypes={consentTypes} />
    );
    expect(getByText('No consent records yet')).toBeTruthy();
  });

  it('shows consent history title', () => {
    const { getByText } = wrap(
      <ConsentHistoryCard consents={[]} isLoading={false} consentTypes={consentTypes} />
    );
    expect(getByText('Consent History')).toBeTruthy();
  });

  it('renders consent records when provided', () => {
    const consents = [
      {
        id: 'c1',
        student_id: 's1',
        consent_type: 'photo',
        granted: true,
        granted_at: '2025-01-10T00:00:00Z',
        revoked_at: null,
        student: { first_name: 'John', last_name: 'Doe' }
      }
    ];
    const { getAllByTestId } = wrap(
      <ConsentHistoryCard consents={consents as any} isLoading={false} consentTypes={consentTypes} />
    );
    expect(getAllByTestId('badge').length).toBeGreaterThan(0);
  });
});
