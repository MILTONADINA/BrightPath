import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const householdsRef: { current: any[] } = { current: [] };

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useHouseholds', () => ({
  useHouseholds: () => ({ households: householdsRef.current, isLoading: false, error: null })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

import HouseholdsManager from '@/pages/finance/HouseholdsManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('HouseholdsManager', () => {
  it('shows the "No households" empty state and a zero count when the list is empty', () => {
    householdsRef.current = [];
    wrap(<HouseholdsManager />);
    expect(screen.getByText('No households')).toBeInTheDocument();
    expect(screen.getByText('0 households')).toBeInTheDocument();
    expect(screen.queryByTestId('table')).not.toBeInTheDocument();
    expect(screen.queryByTestId('errorstate')).not.toBeInTheDocument();
  });

  it('renders canonical household response fields (name, phone, email) and stat counts', () => {
    householdsRef.current = [
      {
        id: 'h1',
        tenant_id: 't1',
        name: 'Okeke Family',
        primary_contact_name: null,
        primary_contact_phone: '+234800111222',
        primary_contact_email: 'okeke@example.com',
        address: '12 Lagos Road',
        created_at: '2026-01-02T00:00:00.000Z',
      },
      {
        id: 'h2',
        tenant_id: 't1',
        name: 'Mwangi Family',
        primary_contact_name: null,
        primary_contact_phone: undefined,
        primary_contact_email: undefined,
        address: undefined,
        created_at: '2026-01-03T00:00:00.000Z',
      },
    ];
    wrap(<HouseholdsManager />);

    // Table cells show real response fields, not the old non-existent household_name/phone/email
    expect(screen.getByText('Okeke Family')).toBeTruthy();
    expect(screen.getByText('Mwangi Family')).toBeTruthy();
    expect(screen.getByText('+234800111222')).toBeTruthy();
    expect(screen.getByText('okeke@example.com')).toBeTruthy();

    // Stat cards count off canonical fields: 1 with email, 1 with phone, 1 with address, 2 total
    expect(screen.getByText('With Email')).toBeTruthy();
    expect(screen.getByText('With Phone')).toBeTruthy();
    expect(screen.getByText('With Address')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
  });
});
