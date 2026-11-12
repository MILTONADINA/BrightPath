import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
let alumniStatsError: Error | null = null;

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useAlumni', () => ({
  useAlumni: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useAlumniEvents: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useAlumniStats: () => ({ data: [], isLoading: false, error: alumniStatsError, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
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

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

import AlumniManager from '@/pages/alumni/AlumniManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AlumniManager', () => {
  it('INV-TRUTH-001: distinguishes an alumni stats outage from zero alumni', () => { alumniStatsError = new Error('offline'); const { getByTestId, queryByText } = wrap(<AlumniManager />); expect(getByTestId('errorstate')).toBeTruthy(); expect(queryByText('Total Alumni')).toBeNull(); alumniStatsError = null; });
  it('renders without crashing', () => {
    const { container } = wrap(<AlumniManager />);
    expect(container).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Feature 45 Test Coverage Map, D4 behaviour anchor (BP-BLUEPRINT-0714).
// ---------------------------------------------------------------------------
import {
  directoryQuery,
  parseDirectoryCount,
  parseDirectoryPage,
  type AlumniDirectoryFilters,
} from '@/lib/api/alumni-directory';

describe('graph-alumni-directory-mentorship D4 behaviour', () => {
  it('BP-BLUEPRINT-0714-AC-001 Search never matches or counts fields without a grant', () => {
    // Only the closed filter vocabulary leaves the browser: a contact point or
    // free-text term smuggled into the filter object is never serialised.
    const smuggled = {
      GRADUATION_YEAR: ['2015'],
      PROGRAMME: ['Science'],
      current_email: ['grad@example.com'],
      search: ['Ama'],
    } as unknown as AlumniDirectoryFilters;
    const q = directoryQuery({ filters: smuggled });
    expect(q.getAll('graduationYear')).toEqual(['2015']);
    expect(q.getAll('programme')).toEqual(['Science']);
    expect(q.has('current_email')).toBe(false);
    expect(q.has('search')).toBe(false);
    expect(q.toString()).not.toContain('grad%40example.com');

    // A suppressed page shows no rows and no count, whatever the body carried,
    // so a removed grant cannot leave an inference in the screen.
    const suppressed = parseDirectoryPage({
      disclosed: false,
      data: [{ profileId: 'p-A', fields: { NAME: 'Ama', EMPLOYER: 'Acme' } }],
      nextCursor: 'c2',
    });
    expect(suppressed).toEqual({ data: [], disclosed: false, nextCursor: null });
    expect(parseDirectoryCount({ disclosed: false, count: 1 })).toEqual({ disclosed: false, count: null });
    // An empty result and a suppressed one are indistinguishable on screen.
    expect(parseDirectoryPage({ disclosed: false, data: [], nextCursor: null })).toEqual(suppressed);

    // Only the fields the server published are shown for a disclosed row.
    const shown = parseDirectoryPage({
      disclosed: true,
      data: [{ profileId: 'p-B', fields: { NAME: 'Kofi', GRADUATION_YEAR: '2015' } }],
      nextCursor: null,
    });
    expect(Object.keys(shown.data[0].fields).sort()).toEqual(['GRADUATION_YEAR', 'NAME']);

    // The Alumni tab is the grant-bound directory; no legacy list of every
    // alumnus with a contact point is rendered.
    const { container } = wrap(<AlumniManager />);
    expect(container.textContent ?? '').not.toMatch(/@example\.com/);
  });
});
