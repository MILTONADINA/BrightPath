import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

let consentError: Error | null = null;
let studentsError: Error | null = null;
vi.mock('@/hooks/useParentalConsent', () => ({
  useParentStudents: () => ({ data: [{ id: 's1', first_name: 'Ada', last_name: 'L' }], isLoading: false, error: studentsError, refetch: vi.fn() }),
  useConsentRecords: () => ({ data: consentError ? undefined : [], isLoading: false, error: consentError, refetch: vi.fn() }),
  useSubmitConsents: () => ({ mutate: vi.fn(), isPending: false }),
  useGrantConsent: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: ({ error }: any) => <div data-testid="errorstate">{error.message}</div> }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>,
  AlertTitle: ({ children, ...props }: any) => <div data-testid="alerttitle" {...props}>{children}</div>
}));

vi.mock('@/pages/parent/ConsentHistoryCard', () => ({
  ConsentHistoryCard: (props: any) => <div data-testid="ConsentHistoryCard">{props.children || 'ConsentHistoryCard'}</div>
}));

vi.mock('@/pages/parent/ConsentDialog', () => ({
  ConsentDialog: (props: any) => <div data-testid="ConsentDialog">{props.children || 'ConsentDialog'}</div>
}));

import ParentalConsentPage from '@/pages/parent/ParentalConsentPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ParentalConsentPage', () => {
  beforeEach(() => { consentError = null; studentsError = null; });
  it('lists the linked child with all six consent types pending when no consent has been recorded', () => {
    wrap(<ParentalConsentPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Parental Consent' })).toBeInTheDocument();
    expect(screen.getByText('Ada L')).toBeInTheDocument();
    expect(screen.getByText('6 consent(s) pending')).toBeInTheDocument();
    expect(screen.getByText('6 Pending')).toBeInTheDocument();
    expect(screen.getAllByText('Pending')).toHaveLength(6);
    expect(screen.getByText('Medical Emergency')).toBeInTheDocument();
    expect(screen.queryByTestId('errorstate')).toBeNull();
  });

  it('surfaces a consent-record outage instead of six pending legal facts', () => {
    consentError = new Error('consents offline');
    wrap(<ParentalConsentPage />);
    expect(screen.getByTestId('errorstate')).toHaveTextContent('consents offline');
    expect(screen.queryByText(/consent\(s\) pending/)).not.toBeInTheDocument();
  });

  it('surfaces a linked-student outage instead of an empty consent page', () => {
    studentsError = new Error('students offline');
    wrap(<ParentalConsentPage />);
    expect(screen.getByTestId('errorstate')).toHaveTextContent('students offline');
    expect(screen.queryByText('Ada L')).not.toBeInTheDocument();
  });
});
