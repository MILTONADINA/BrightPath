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

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

const teacherApi = vi.hoisted(() => ({ fetchUpcomingClassesToday: vi.fn() }));
vi.mock('@/lib/api/teacher', () => ({
  fetchUpcomingClassesToday: teacherApi.fetchUpcomingClassesToday,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import { UpcomingClassesWidget } from '@/components/teachers/UpcomingClassesWidget';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('UpcomingClassesWidget', () => {
  beforeEach(() => {
    teacherApi.fetchUpcomingClassesToday.mockReset();
  });

  it('shows the loading card while today\'s schedule loads', () => {
    teacherApi.fetchUpcomingClassesToday.mockReturnValue(new Promise(() => undefined));
    const { getByText } = wrap(<UpcomingClassesWidget />);
    expect(getByText('Loading schedule...')).toBeInTheDocument();
  });

  it('shows the no-classes message when nothing is scheduled today', async () => {
    teacherApi.fetchUpcomingClassesToday.mockResolvedValue([]);
    const { findByText } = wrap(<UpcomingClassesWidget />);
    expect(await findByText('No upcoming classes today')).toBeInTheDocument();
    expect(teacherApi.fetchUpcomingClassesToday).toHaveBeenCalledWith();
  });

  it('lists each class with subject, class, HH:MM times and room, using fallbacks for missing data', async () => {
    teacherApi.fetchUpcomingClassesToday.mockResolvedValue([
      { id: 'c1', start_time: '23:58:00', end_time: '23:59:00', room: 'Lab 1', subject: { name: 'Chemistry' }, class: { name: 'Form 4 East' } },
      { id: 'c2', start_time: '00:00:00', end_time: '00:01:00', room: null, subject: null, class: null },
    ]);
    const { findByText, getByText } = wrap(<UpcomingClassesWidget />);
    expect(await findByText('Chemistry')).toBeInTheDocument();
    expect(getByText('Form 4 East')).toBeInTheDocument();
    expect(getByText('23:58 - 23:59')).toBeInTheDocument();
    expect(getByText('Lab 1')).toBeInTheDocument();
    expect(getByText('Unknown Subject')).toBeInTheDocument();
    expect(getByText('Unknown Class')).toBeInTheDocument();
    expect(getByText('No Room')).toBeInTheDocument();
  });
});
