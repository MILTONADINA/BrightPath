import { beforeEach, describe, it, expect, vi } from 'vitest';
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

const presets = vi.hoisted(() => ({
  state: {
    data: [] as Array<{ id: string; name: string; code: string; type?: string; description?: string; tags?: string[] }>,
    isLoading: false,
    error: null as Error | null,
  },
}));

vi.mock('@/hooks/useDepartmentPresets', () => ({
  useDepartmentPresets: () => presets.state,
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

import DepartmentPresetsPage from '@/pages/admin/DepartmentPresetsPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const statValue = (label: string, getByText: (t: string) => HTMLElement) =>
  getByText(label).closest('[data-testid="card"]')?.querySelector('[data-testid="cardcontent"]')?.textContent;

describe('DepartmentPresetsPage', () => {
  beforeEach(() => {
    presets.state = { data: [], isLoading: false, error: null };
  });

  it('shows the no-presets message when none are available', () => {
    const { getByText, getByTestId } = wrap(<DepartmentPresetsPage />);
    expect(getByTestId('pageheader')).toHaveAttribute('title', 'Department Presets');
    expect(getByText('No presets available')).toBeInTheDocument();
    expect(getByText('0 department presets available')).toBeInTheDocument();
  });

  it('lists presets with their first two tags and counts academic and administrative ones', () => {
    presets.state.data = [
      { id: 'p1', name: 'Mathematics', code: 'MATH', type: 'academic', description: 'Maths dept', tags: ['stem', 'core', 'exam'] },
      { id: 'p2', name: 'Bursary', code: 'BUR', type: 'administrative' },
      { id: 'p3', name: 'Sciences', code: 'SCI', type: 'academic' },
    ];
    const { getByText, queryByText } = wrap(<DepartmentPresetsPage />);
    expect(getByText('Mathematics')).toBeInTheDocument();
    expect(getByText('MATH')).toBeInTheDocument();
    expect(getByText('core')).toBeInTheDocument();
    expect(queryByText('exam')).toBeNull();
    expect(getByText('Bursary')).toBeInTheDocument();
    expect(statValue('Total', getByText)).toBe('3');
    expect(statValue('Academic', getByText)).toBe('2');
    expect(statValue('Administrative', getByText)).toBe('1');
  });

  it('shows the error state instead of the presets table when loading fails', () => {
    presets.state.error = new Error('offline');
    const { getByTestId, queryByText } = wrap(<DepartmentPresetsPage />);
    expect(getByTestId('errorstate')).toHaveAttribute('title', 'Failed to load');
    expect(queryByText('No presets available')).toBeNull();
  });
});
