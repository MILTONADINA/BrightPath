import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' })
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

// Only the data hook is stubbed. `Music` and `Users` — which an earlier revision
// of this file claimed were undefined, justifying a whole-page stub — are imported
// by the page on lines 10-11; the real render below proves it.
const clubs = vi.hoisted(() => ({
  state: {
    data: undefined as any,
    isLoading: false,
    error: null as unknown,
    createMutation: { mutate: (..._a: any[]) => {}, isPending: false } as any,
  },
  tenantIdSeen: undefined as unknown,
  filtersSeen: undefined as any,
}));

vi.mock('@/hooks/jss/useStudentClubs', () => ({
  useStudentClubPage: (tenantId?: string, filters?: any) => {
    clubs.tenantIdSeen = tenantId;
    clubs.filtersSeen = filters;
    const search = filters?.search?.toLowerCase();
    if (!search || !clubs.state.data) return clubs.state;
    const rows = clubs.state.data.data.filter((club: any) => club.name.toLowerCase().includes(search));
    return { ...clubs.state, data: { ...clubs.state.data, data: rows, meta: { ...clubs.state.data.meta, total: rows.length } } };
  },
}));

import ClubsManagement from '@/pages/jss/ClubsManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const CLUBS = [
  { id: 'c1', name: 'Science Club', category: 'academic', description: 'Weekly experiments', meeting_schedule: 'Fri 4pm' },
  { id: 'c2', name: 'Athletics', category: 'sports', description: null, meeting_schedule: null },
  { id: 'c3', name: 'Drama Society', category: 'arts', description: 'Stagecraft', meeting_schedule: 'Wed 3pm' },
  { id: 'c4', name: 'Red Cross', category: 'service', description: 'First aid', meeting_schedule: null },
];

// Stat labels ('Academic', 'Sports') also appear as category tabs, so resolve
// the one that sits inside a stat Card (MUI Paper) and read that card's number.
const statValue = (label: string) => {
  const card = screen
    .getAllByText(label)
    .map((el) => el.closest('.MuiPaper-root'))
    .find((el): el is HTMLElement => el !== null);
  if (!card) throw new Error(`no stat card for ${label}`);
  return card.textContent ?? '';
};

beforeEach(() => {
  clubs.state = {
    data: {
      data: CLUBS,
      meta: {
        total: 4, page: 1, limit: 25, hasMore: false,
        summary: { total: 4, byCategory: { academic: 1, sports: 1, arts: 1, service: 1 } },
      },
    },
    isLoading: false,
    error: null,
    createMutation: { mutate: vi.fn(), isPending: false },
  };
  clubs.tenantIdSeen = undefined;
  clubs.filtersSeen = undefined;
});

describe('ClubsManagement', () => {
  it('renders the real page heading and create action', () => {
    wrap(<ClubsManagement />);
    expect(screen.getByText('Clubs & Societies')).toBeTruthy();
    expect(screen.getByText('Manage student clubs, societies, and extracurricular activities')).toBeTruthy();
    expect(screen.getByText('Create Club')).toBeTruthy();
  });

  it('scopes the clubs query to the signed-in tenant and the selected category', () => {
    wrap(<ClubsManagement />);
    expect(clubs.tenantIdSeen).toBe('t1');
    expect(clubs.filtersSeen).toMatchObject({ category: 'all', page: 1, limit: 25 });
  });

  it('counts clubs per stat card from the real data', () => {
    wrap(<ClubsManagement />);
    expect(statValue('Total Clubs')).toContain('4');
    expect(statValue('Academic')).toContain('1');
    expect(statValue('Sports')).toContain('1');
    // arts + service are summed into one card.
    expect(statValue('Arts & Service')).toContain('2');
  });

  it('renders every category tab, including the ones using the Music and People icons', () => {
    wrap(<ClubsManagement />);
    for (const label of ['All Clubs', 'Academic', 'Sports', 'Arts', 'Service', 'Technology', 'Other']) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
  });

  it('renders a card per club with description, category badge and schedule', () => {
    wrap(<ClubsManagement />);
    expect(screen.getByText('4 clubs found')).toBeTruthy();
    const science = screen.getByText('Science Club').closest('div')!.parentElement!.parentElement!;
    expect(within(science as HTMLElement).getByText('Weekly experiments')).toBeTruthy();
    expect(within(science as HTMLElement).getByText('academic')).toBeTruthy();
    expect(within(science as HTMLElement).getByText('Fri 4pm')).toBeTruthy();
    // A club with no description gets the placeholder, not an empty cell.
    expect(screen.getByText('No description provided')).toBeTruthy();
  });

  it('sends search to the authoritative server population while retaining aggregate cards', async () => {
    wrap(<ClubsManagement />);
    fireEvent.change(screen.getByPlaceholderText('Search clubs...'), { target: { value: 'dra' } });
    await waitFor(() => expect(clubs.filtersSeen.search).toBe('dra'));
    expect(screen.getByText('1 clubs found')).toBeTruthy();
    expect(screen.getByText('Drama Society')).toBeTruthy();
    expect(screen.queryByText('Science Club')).toBeNull();
    // Stats stay on the unfiltered set.
    expect(statValue('Total Clubs')).toContain('4');
  });

  it('shows the search-specific empty state when the server returns no matches', async () => {
    wrap(<ClubsManagement />);
    fireEvent.change(screen.getByPlaceholderText('Search clubs...'), { target: { value: 'zzz' } });
    expect(await screen.findByText('No Clubs Found')).toBeTruthy();
    expect(screen.getByText('No clubs match your search criteria.')).toBeTruthy();
  });

  it('shows the create-first empty state when the tenant has no clubs', () => {
    clubs.state = { ...clubs.state, data: { ...clubs.state.data, data: [], meta: { ...clubs.state.data.meta, total: 0, summary: { total: 0, byCategory: {} } } } };
    wrap(<ClubsManagement />);
    expect(screen.getByText('No Clubs Found')).toBeTruthy();
    expect(screen.getByText("No clubs have been created yet. Click 'Create Club' to add one.")).toBeTruthy();
  });

  it('hides the stats and grid while loading', () => {
    clubs.state = { ...clubs.state, data: undefined, isLoading: true };
    wrap(<ClubsManagement />);
    expect(screen.getByText('Clubs & Societies')).toBeTruthy();
    expect(screen.queryByText('Total Clubs')).toBeNull();
    expect(screen.queryByText('Active Clubs')).toBeNull();
  });

  it('renders the error state instead of an empty grid when the query fails', () => {
    clubs.state = { ...clubs.state, data: undefined, error: new Error('boom') };
    wrap(<ClubsManagement />);
    expect(screen.getByText('Failed to load clubs')).toBeTruthy();
    expect(screen.queryByText('Active Clubs')).toBeNull();
  });
});
