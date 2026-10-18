import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const beceApi = vi.hoisted(() => ({
  count: vi.fn().mockResolvedValue(12),
  students: vi.fn().mockResolvedValue([]),
  modules: vi.fn().mockResolvedValue([]),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/api/students-count', () => ({ fetchActiveStudentCount: () => beceApi.count() }));
vi.mock('@/lib/api/institution', () => ({
  fetchActiveStudents: () => beceApi.students(),
  fetchBECEPrepModules: () => beceApi.modules(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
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

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/exams/PracticeTestList', () => ({
  PracticeTestList: ({ children, ...props }: any) => <div data-testid="practicetestlist" {...props}>{children}</div>
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error">read-error</div> }));

import BECEPrep from '@/pages/jss/BECEPrep';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('BECEPrep', () => {
  it('INV-TRUTH-001: distinguishes a student-count outage from zero active students', async () => {
    beceApi.count.mockRejectedValueOnce(new Error('offline'));
    const localQc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { findByTestId, queryByText } = render(<QueryClientProvider client={localQc}><MemoryRouter><BECEPrep /></MemoryRouter></QueryClientProvider>);
    expect(await findByTestId('read-error')).toBeTruthy();
    expect(queryByText('Active Students')).toBeNull();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<BECEPrep />);
    expect(container).toBeTruthy();
  });

  // #34: "Avg. Progress" printed a definite "0%" and a <Progress value={0} /> bar
  // with no query behind either, next to three cards computed from tenant data.
  // No per-student module progress source exists (fetchBECEPrepModules returns []
  // because the backend has no BECE endpoint), so the honest render is an em dash
  // — the same convention the Active Students card already uses.
  it('renders an em dash for Avg. Progress instead of asserting 0%', () => {
    const { getAllByTestId, queryByTestId, container } = wrap(<BECEPrep />);
    const cards = getAllByTestId('card');
    const progressCard = cards.find((c) => c.textContent?.includes('Avg. Progress'));
    expect(progressCard).toBeTruthy();
    expect(progressCard?.textContent).toContain('\u2014');
    expect(progressCard?.textContent).not.toContain('0%');
    // The zero-valued bar is gone too — a full-width empty bar reads as a real
    // measurement of "no progress".
    expect(queryByTestId('progress')).toBeNull();
    expect(container.textContent).not.toContain('0%');
  });

  it('labels the unmeasured progress figure as coming soon', () => {
    const { getAllByTestId } = wrap(<BECEPrep />);
    const cards = getAllByTestId('card');
    const progressCard = cards.find((c) => c.textContent?.includes('Avg. Progress'));
    const dash = progressCard?.querySelector('[aria-label]');
    expect(dash?.getAttribute('aria-label')?.toLowerCase()).toContain('coming soon');
    expect(dash?.getAttribute('title')?.toLowerCase()).toContain('coming soon');
  });
});
