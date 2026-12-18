import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const fetchAssessmentWorkflowStats = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/grades', () => ({
  fetchAssessmentWorkflowStats: (...args: unknown[]) => fetchAssessmentWorkflowStats(...args),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

import AssessmentStats from '@/components/assessments/AssessmentStats';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={makeQc()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AssessmentStats', () => {
  it('fetches the workflow stats and shows each figure under its card title', async () => {
    fetchAssessmentWorkflowStats.mockReset();
    fetchAssessmentWorkflowStats.mockResolvedValue({ total: 12, completed: 7, pending: 3, inReview: 2 });
    wrap(<AssessmentStats />);
    const statOf = async (title: string) => {
      const heading = await screen.findByText(title);
      return heading.closest('[data-testid="card"]')?.querySelector('[data-testid="cardcontent"]')?.textContent?.trim();
    };
    expect(await statOf('Total Assessments')).toBe('12');
    expect(await statOf('Completed')).toBe('7');
    expect(await statOf('Pending')).toBe('3');
    expect(await statOf('In Review')).toBe('2');
    expect(fetchAssessmentWorkflowStats).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Assessment statistics unavailable')).toBeNull();
  });

  it('shows a failure instead of four fabricated zero statistics', async () => {
    fetchAssessmentWorkflowStats.mockRejectedValue(new Error('stats failed'));
    wrap(<AssessmentStats />);
    await waitFor(() => expect(screen.getByText('Assessment statistics unavailable')).toBeInTheDocument());
    expect(screen.queryByText('Total Assessments')).toBeNull();
  });
});
