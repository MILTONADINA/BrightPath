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

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/api/institution', () => ({

}));

const hb = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: hb.get },
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/EmptyState', () => ({
  EmptyState: ({ children, ...props }: any) => <div data-testid="emptystate" {...props}>{children}</div>
}));

vi.mock('@/components/secondary/CareerSessionDialog', () => ({
  CareerSessionDialog: ({ children, ...props }: any) => <div data-testid="careersessiondialog" {...props}>{children}</div>
}));

import CareerCounseling from '@/pages/secondary/CareerCounseling';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={makeQc()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const sessionRow = {
  id: 'sess-1',
  student_id: 'student-0001-abcd',
  assessment_date: '2026-01-02T00:00:00.000Z',
  assessment_type: 'counselor_session',
  counselor_notes: 'Discussed STEM pathway',
  recommended_careers: ['Engineer'],
};

describe('CareerCounseling', () => {
  beforeEach(() => {
    hb.get.mockReset();
    hb.get.mockImplementation((url: string) => {
      if (url.endsWith('/stats')) {
        return Promise.resolve({ data: { totalSessions: 41, studentsCounseled: 17, assessmentsDone: 13, pendingReviews: 7, totalForm4Students: 53 } });
      }
      return Promise.resolve({ data: [sessionRow] });
    });
  });

  it('renders without crashing', () => {
    const { container } = wrap(<CareerCounseling />);
    expect(container).toBeTruthy();
  });

  it('shows an error and no partial or zero metrics when the stats request fails', async () => {
    hb.get.mockImplementation((url: string) => {
      if (url.endsWith('/stats')) return Promise.reject(new Error('career stats unavailable'));
      return Promise.resolve({ data: [sessionRow] });
    });

    wrap(<CareerCounseling />);

    expect(await screen.findByTestId('errorstate')).toBeTruthy();
    expect(screen.queryByText('Pending Reviews')).toBeNull();
    expect(screen.queryByText('0')).toBeNull();
    expect(screen.queryByText('N/A')).toBeNull();
  });

  it('preserves all successful stats values without session-derived substitutions', async () => {
    wrap(<CareerCounseling />);

    expect(await screen.findByText('41')).toBeTruthy();
    expect(screen.getByText('17')).toBeTruthy();
    expect(screen.getByText('13')).toBeTruthy();
    expect(screen.getByText('7')).toBeTruthy();
    expect(screen.getByText(/of 53 Form 4s/)).toBeTruthy();
    expect(screen.queryByTestId('errorstate')).toBeNull();
  });

  it('preserves a successful all-zero stats response as genuine zeroes', async () => {
    hb.get.mockImplementation((url: string) => {
      if (url.endsWith('/stats')) {
        return Promise.resolve({ data: { totalSessions: 0, studentsCounseled: 0, assessmentsDone: 0, pendingReviews: 0, totalForm4Students: 0 } });
      }
      return Promise.resolve({ data: [] });
    });

    wrap(<CareerCounseling />);

    expect(await screen.findByText('Pending Reviews')).toBeTruthy();
    expect(screen.getAllByText('0')).toHaveLength(4);
    expect(screen.getByText(/of 0 Form 4s/)).toBeTruthy();
    expect(screen.queryByTestId('errorstate')).toBeNull();
  });

  it('renders the session row action buttons as honestly-disabled (no dead clickable affordance)', async () => {
    const { findByText } = wrap(<CareerCounseling />);
    const viewBtn = await findByText('View Details');
    const followBtn = await findByText('Schedule Follow-up');
    expect(viewBtn).toBeDisabled();
    expect(followBtn).toBeDisabled();
    expect(viewBtn.getAttribute('title')).toMatch(/coming soon/i);
    expect(followBtn.getAttribute('aria-label')).toMatch(/coming soon/i);
  });
});
