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

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

import { CoursePerformanceCard } from '@/components/analytics/CoursePerformanceCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CoursePerformanceCard', () => {
  it('renders real per-subject averages passed via props', () => {
    const { getByText } = wrap(
      <CoursePerformanceCard
        courses={[
          { name: 'Biology', average: 64, trend: 'up' },
          { name: 'Chemistry', average: 41, trend: 'down' },
        ]}
      />,
    );
    expect(getByText('Biology')).toBeTruthy();
    expect(getByText('64%')).toBeTruthy();
    expect(getByText('Chemistry')).toBeTruthy();
    expect(getByText('41%')).toBeTruthy();
  });

  it('does NOT render the old hardcoded placeholder subjects', () => {
    const { queryByText } = wrap(<CoursePerformanceCard courses={[]} />);
    // The fabricated demo numbers (Math 85, English 78, …) must be gone.
    expect(queryByText('85%')).toBeNull();
    expect(queryByText('Mathematics')).toBeNull();
  });

  it('shows an empty state when there is no course performance data', () => {
    const { getByText } = wrap(<CoursePerformanceCard courses={[]} />);
    expect(getByText('No course performance data')).toBeTruthy();
  });

  it('shows a loading state while fetching', () => {
    const { getByText } = wrap(
      <CoursePerformanceCard courses={[]} isLoading />,
    );
    expect(getByText(/Loading course performance/i)).toBeTruthy();
  });
});
