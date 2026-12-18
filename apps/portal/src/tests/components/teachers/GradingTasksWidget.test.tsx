import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

const fetchGradingTasks = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/teacher', () => ({ fetchGradingTasks }));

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

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

import { GradingTasksWidget } from '@/components/teachers/GradingTasksWidget';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('GradingTasksWidget', () => {
  it('loads tasks once and shows the no-pending-tasks state for an empty list', async () => {
    fetchGradingTasks.mockResolvedValue([]);
    wrap(<GradingTasksWidget />);
    expect(screen.getByText('Loading tasks...')).toBeInTheDocument();
    expect(await screen.findByText(/No pending grading tasks/)).toBeInTheDocument();
    expect(fetchGradingTasks).toHaveBeenCalledWith();
  });

  it('labels the sum as belonging only to the shown capped tasks', async () => {
    fetchGradingTasks.mockResolvedValue([
      { id: 'a1', assessment: 'Midterm', subject: 'Math', class: 'A', pending: 4, submitted: 6, total: 10, deadline: 'Tomorrow' },
      { id: 'a2', assessment: 'Quiz', subject: 'Science', class: 'B', pending: 3, submitted: 2, total: 5, deadline: 'Friday' },
    ]);
    wrap(<GradingTasksWidget />);

    expect(await screen.findByText('7 pending in shown tasks')).toBeTruthy();
    expect(screen.queryByText('7 pending')).toBeNull();
  });
});
