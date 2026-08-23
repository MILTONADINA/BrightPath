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

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/pages/secondary/FormStreamingCombinationsTab', () => ({
  FormStreamingCombinationsTab: (props: any) => <div data-testid="FormStreamingCombinationsTab">{props.children || 'FormStreamingCombinationsTab'}</div>
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error">read-error</div> }));

const fetchFormStreamsWithTenant = vi.fn().mockResolvedValue([]);
const fetchFormRankingHistory = vi.fn().mockResolvedValue([]);
const fetchSubjectCombinations = vi.fn().mockResolvedValue([]);
vi.mock('@/lib/api/institution', () => ({
  fetchFormStreamsWithTenant: (...args: any[]) => fetchFormStreamsWithTenant(...args),
  fetchFormRankingHistory: (...args: any[]) => fetchFormRankingHistory(...args),
  fetchSubjectCombinations: (...args: any[]) => fetchSubjectCombinations(...args),
}));

import FormStreaming from '@/pages/secondary/FormStreaming';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('FormStreaming', () => {
  it('INV-TRUTH-001: distinguishes a combinations outage from zero combinations', async () => {
    fetchSubjectCombinations.mockRejectedValueOnce(new Error('offline'));
    const localQc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { findByTestId, queryByText } = render(<QueryClientProvider client={localQc}><MemoryRouter><FormStreaming /></MemoryRouter></QueryClientProvider>);
    expect(await findByTestId('read-error')).toBeTruthy();
    expect(queryByText('Subject Combinations')).toBeNull();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<FormStreaming />);
    expect(container).toBeTruthy();
  });

  it('queries form streams tenant-first without a backend-ignored form-level filter', async () => {
    wrap(<FormStreaming />);
    await vi.waitFor(() => expect(fetchFormStreamsWithTenant).toHaveBeenCalled());
    const [tenantId, academicYearId, formLevel] = fetchFormStreamsWithTenant.mock.calls[0];
    // tenant id from auth profile must lead (not collapse into academicYearId)
    expect(tenantId).toBe('t1');
    // academicYearId must be the year string, not the tenant id
    expect(academicYearId).not.toBe('t1');
    expect(typeof academicYearId).toBe('string');
    // the Form selector no longer drives a phantom (backend-ignored) streams filter
    expect(formLevel).toBeUndefined();
  });

  it('renders the raw stream name without a bogus "Form 0" prefix', async () => {
    fetchFormStreamsWithTenant.mockResolvedValueOnce([
      { id: 's1', tenant_id: 't1', academic_year_id: 'y1', form_level: 0, stream_name: 'East', is_active: true, created_at: '2026-01-01T00:00:00.000Z' },
    ]);
    const localQc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { findByText, queryByText } = render(
      <QueryClientProvider client={localQc}><MemoryRouter><FormStreaming /></MemoryRouter></QueryClientProvider>
    );
    expect(await findByText('East')).toBeTruthy();
    expect(queryByText(/Form 0/)).toBeNull();
  });

  it('renders the server-resolved class teacher without invented combination labels', async () => {
    fetchFormStreamsWithTenant.mockResolvedValueOnce([
      {
        id: 's-teacher',
        tenant_id: 't1',
        academic_year_id: 'y1',
        form_level: 0,
        stream_name: 'Form 2 North',
        class_teacher_id: 'staff-1',
        class_teacher_name: 'Amina Njeri',
        is_active: true,
        created_at: '2026-01-01T00:00:00.000Z',
      },
    ]);
    const localQc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { findByText, queryByText } = render(
      <QueryClientProvider client={localQc}><MemoryRouter><FormStreaming /></MemoryRouter></QueryClientProvider>
    );

    // INV-CONTRACT-004 + INV-TRUTH-002: render the field the endpoint writes;
    // never turn absent, schema-less combination data into plausible labels.
    expect(await findByText('Form 2 North')).toBeTruthy();
    expect(await findByText('Amina Njeri')).toBeTruthy();
    expect(queryByText('General')).toBeNull();
    expect(queryByText('mixed')).toBeNull();
  });
});
