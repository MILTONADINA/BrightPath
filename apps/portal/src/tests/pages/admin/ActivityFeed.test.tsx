/**
 * ActivityFeed tests — the REAL page is rendered.
 *
 * A previous revision vi.mock'd '@/pages/admin/ActivityFeed' and asserted on the
 * stub, justified by a comment claiming `allLoading` and `error` were undeclared.
 * They are declared, on line 47 of the page. Only the two query hooks are stubbed
 * here; the icon/colour/description helpers stay real via importActual.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const feed = vi.hoisted(() => ({
  page: { data: undefined as any, isLoading: false, error: null as unknown, refetch: vi.fn() },
  querySeen: undefined as Record<string, unknown> | undefined,
}));

vi.mock('@/hooks/useActivityFeed', async () => {
  const actual = await vi.importActual<typeof import('@/hooks/useActivityFeed')>(
    '@/hooks/useActivityFeed',
  );
  return {
    ...actual,
    useActivityPage: (query: Record<string, unknown>) => {
      feed.querySeen = query;
      return feed.page;
    },
  };
});

import ActivityFeed from '@/pages/admin/ActivityFeed';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const ACTIVITIES = [
  {
    id: 'a1', type: 'payment_received', action: 'payment_received', entity_type: 'invoice',
    created_at: new Date(Date.now() - 60_000).toISOString(),
    profiles: { full_name: 'Grace Mwangi' }, metadata: null,
  },
  {
    id: 'a2', type: 'student_enrolled', action: 'student_enrolled', entity_type: 'student',
    created_at: new Date(Date.now() - 3_600_000).toISOString(),
    profiles: null, metadata: { description: 'Enrolled Amina into Form 1' },
  },
];

beforeEach(() => {
  feed.page = {
    data: {
      data: [],
      meta: {
        total: 0,
        limit: 50,
        offset: 0,
        hasMore: false,
        categories: [
          { value: 'students', label: 'Students' },
          { value: 'payments', label: 'Payments and invoices' },
        ],
      },
    },
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  };
  feed.querySeen = undefined;
});

describe('ActivityFeed', () => {
  it('renders the real page header and filter card', () => {
    wrap(<ActivityFeed />);
    expect(screen.getByText('Activity Feed')).toBeTruthy();
    expect(screen.getByText('Monitor system-wide activities and actions')).toBeTruthy();
    expect(screen.getByText('Filters')).toBeTruthy();
    expect(screen.getByText('Recent Activities')).toBeTruthy();
  });

  it('defaults to all activities at a limit of 50', () => {
    wrap(<ActivityFeed />);
    expect(feed.querySeen).toEqual({ limit: 50, offset: 0, category: '' });
  });

  it('shows the empty state when there are no activities', () => {
    wrap(<ActivityFeed />);
    expect(screen.getByText('No activities found')).toBeTruthy();
    expect(screen.getByText('System activities will appear here as they occur')).toBeTruthy();
    expect(screen.getByText('Showing 0 of 0 matching activities')).toBeTruthy();
  });

  it('renders each activity with its real icon, entity badge and description', () => {
    feed.page.data = {
      ...feed.page.data,
      data: ACTIVITIES,
      meta: { ...feed.page.data.meta, total: 120, hasMore: true },
    };
    wrap(<ActivityFeed />);
    expect(screen.getByText('Showing 2 of 120 matching activities')).toBeTruthy();
    expect(screen.queryByText('2 activities found')).toBeNull();

    // getActivityIcon / formatActivityDescription are the REAL helpers.
    expect(screen.getByText('💰')).toBeTruthy();
    expect(screen.getByText('👨‍🎓')).toBeTruthy();

    const paid = screen.getByText('payment received').closest('div')!.parentElement!.parentElement!;
    expect(within(paid as HTMLElement).getByText('invoice')).toBeTruthy();
    // No metadata.description -> falls back to "<actor> <action>".
    expect(screen.getByText('Grace Mwangi payment received')).toBeTruthy();
    expect(screen.getByText('by Grace Mwangi')).toBeTruthy();

    // metadata.description wins over the derived text.
    expect(screen.getByText('Enrolled Amina into Form 1')).toBeTruthy();
    expect(screen.queryByText('Someone student enrolled')).toBeNull();
  });

  it('renders a relative timestamp per activity', () => {
    feed.page.data = { ...feed.page.data, data: ACTIVITIES };
    wrap(<ActivityFeed />);
    expect(screen.getByText('1 minute ago')).toBeTruthy();
    expect(screen.getByText('about 1 hour ago')).toBeTruthy();
  });

  it('shows a spinner while the all-activities query loads', () => {
    feed.page = { ...feed.page, data: undefined, isLoading: true, error: null };
    wrap(<ActivityFeed />);
    expect(screen.queryByText('Activity Feed')).toBeNull();
    expect(screen.getByRole('progressbar')).toBeTruthy();
  });

  it('renders the error state when the all-activities query fails', () => {
    feed.page = { ...feed.page, data: undefined, isLoading: false, error: new Error('boom') };
    wrap(<ActivityFeed />);
    expect(screen.queryByText('Activity Feed')).toBeNull();
    expect(screen.getByText('Failed to load')).toBeTruthy();
  });

});
