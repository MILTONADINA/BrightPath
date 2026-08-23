import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));

vi.mock('@/lib/api/institution', () => ({
  fetchCareerExplorationActivities: vi.fn().mockResolvedValue([]),
  createCareerExplorationActivity: vi.fn().mockResolvedValue({}),
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error">read-error</div> }));

vi.mock('@/pages/jss/CreateActivityDialog', () => ({
  CreateActivityDialog: (props: any) => props.open ? <div data-testid="CreateActivityDialog" /> : null,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>,
}));

import CareerExploration from '@/pages/jss/CareerExploration';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CareerExploration', () => {
  it('INV-TRUTH-001: distinguishes an activities outage from zero activities', async () => {
    const api = await import('@/lib/api/institution');
    vi.mocked(api.fetchCareerExplorationActivities).mockRejectedValueOnce(new Error('offline'));
    const localQc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { findByTestId, queryByText } = render(<QueryClientProvider client={localQc}><MemoryRouter><CareerExploration /></MemoryRouter></QueryClientProvider>);
    expect(await findByTestId('read-error')).toBeTruthy();
    expect(queryByText('No career activities scheduled')).toBeNull();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<CareerExploration />);
    expect(container).toBeTruthy();
  });

  it('renders career clusters card', () => {
    const { getAllByTestId } = wrap(<CareerExploration />);
    expect(getAllByTestId('card').length).toBeGreaterThan(0);
  });

  it('INV-TRUTH-003: filters activities when a career cluster is selected', () => {
    const { getByText } = wrap(<CareerExploration />);
    const cluster = getByText('Engineering & Technology').closest('button');
    expect(cluster).toBeTruthy();

    fireEvent.click(cluster!);

    expect(getByText('No activities scheduled for Engineering & Technology.')).toBeTruthy();
  });

  it('renders tabs', () => {
    const { getByTestId } = wrap(<CareerExploration />);
    expect(getByTestId('tabs')).toBeTruthy();
  });

  it('renders Schedule Activity button', () => {
    const { getAllByTestId } = wrap(<CareerExploration />);
    expect(getAllByTestId('button').length).toBeGreaterThan(0);
  });

  it('does not show CreateActivityDialog when closed', () => {
    const { container } = wrap(<CareerExploration />);
    expect(container.querySelector('[data-testid="CreateActivityDialog"]')).toBeNull();
  });

  it('shows only today-or-later activities as upcoming (past events excluded)', async () => {
    const api = await import('@/lib/api/institution');
    const iso = (offsetDays: number) => {
      const d = new Date();
      d.setDate(d.getDate() + offsetDays);
      return d.toISOString().split('T')[0];
    };
    const activity = (id: string, title: string, offset: number) => ({
      id, tenant_id: 't1', activity_type: 'career_talk', title,
      date: iso(offset), is_completed: false, created_at: '',
    });
    (api.fetchCareerExplorationActivities as unknown as ReturnType<typeof vi.fn>)
      .mockResolvedValue([activity('p', 'Past Activity', -5), activity('f', 'Future Activity', 5)]);

    const freshQc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { findAllByText, getAllByText } = render(
      <QueryClientProvider client={freshQc}><MemoryRouter><CareerExploration /></MemoryRouter></QueryClientProvider>
    );

    // Future activity renders in both the full Activities list and the Upcoming tab.
    expect(await findAllByText('Future Activity')).toHaveLength(2);
    // Past activity renders only in the full Activities list, never in Upcoming.
    expect(getAllByText('Past Activity')).toHaveLength(1);
  });
});
