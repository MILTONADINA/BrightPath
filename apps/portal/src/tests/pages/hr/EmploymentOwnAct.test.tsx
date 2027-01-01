/** Feature 17 AS-EC-AC9 and AC11: one-grant holders, the staff record and long lists. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { routeAdmittedByGrant } from '@/components/navigation/capability-projection/grantRouting';
import { EmploymentTabsContainer } from '@/components/staff/employment/EmploymentTabsContainer';
import { PARTITION_FIELDS } from '@/components/staff/employment/partitionFields';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import { STAFF_DATA_PARTITIONS } from '@/lib/api/hr-employments';
import EmploymentRecordsPage from '@/pages/hr/EmploymentRecordsPage';
import StaffDetails from '@/pages/staff/StaffDetails';
import { adminRoutes } from '@/routes/admin.routes';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }));
const held = vi.hoisted(() => ({ ids: new Set<string>() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get: vi.fn().mockRejectedValue(new Error('off')), post: vi.fn() },
}));
vi.mock('@/lib/api/staff', () => ({
  fetchStaffById: vi.fn().mockResolvedValue({
    id: 's1', user_id: 'u1', organization_id: 'o1', staff_number: 'S1',
  }),
  updateStaff: vi.fn(),
}));
vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted: held.ids, fetchedAtMs: Date.now() }),
}));

const HREF = '/hr/employment-records';
const show = (ui: ReactElement) =>
  render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
const projection = () => ({ status: 'ready' as const, admitted: held.ids, fetchedAtMs: Date.now() });
const choice = (staff_id: string, display_name: string, employment: object | null) => ({
  staff_id, display_name, organization_id: 'o1', school_name: 'Hill', employment,
});
const bare = { id: 'e1', current_version: 1, effective_from: null, effective_to: null, exit: null };

function answer(people: object[]) {
  api.get.mockImplementation((url: string) => {
    if (url === '/hr/employment-choices') return Promise.resolve({ data: { data: people, next_cursor: null } });
    if (url.includes('linkage-proposals')) return Promise.resolve({ data: { data: [], next_cursor: null } });
    return Promise.reject({ response: { status: 403, data: {} } });
  });
  api.post.mockResolvedValue({ data: {} });
}

/** The real menu, every candidate offered, as a person with no role row sees it. */
function menuOffers(): string[] {
  const candidates = buildNavigationItems(() => true, 'development');
  return filterNavigation(candidates, projection(), { mode: 'development' })
    .items.map((item) => item.href)
    .filter((href) => href === HREF);
}

async function pick(name: RegExp | string, option: string) {
  fireEvent.mouseDown(await screen.findByRole('combobox', { name }));
  fireEvent.click(await within(screen.getByRole('listbox')).findByText(option));
}

beforeEach(() => {
  vi.clearAllMocks();
  held.ids = new Set();
});
afterEach(() => cleanup());

describe('AS-EC-AC9 from the menu to the saved act', () => {
  it.each(STAFF_DATA_PARTITIONS)('only hr.partition.%s.write', async (partition) => {
    held.ids = new Set([`hr.partition.${partition}.write`]);
    answer([choice('s1', 'Ada', bare)]);
    expect(menuOffers()).toEqual([HREF]);
    expect(routeAdmittedByGrant(HREF, projection())).toBe(true);
    expect(adminRoutes.map((route) => route.path)).toContain(HREF);
    show(<EmploymentRecordsPage />);
    await pick('Staff member', 'Ada (Hill)');
    const form = within(await screen.findByRole('form', { name: 'Record values' }));
    expect(screen.getAllByRole('tab', { name: /./ }).length).toBe(2);
    expect(screen.queryByRole('tab', { name: 'Employment' })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Linkage review' })).toBeNull();
    for (const field of PARTITION_FIELDS[partition].filter((f) => !f.optional)) {
      const label = new RegExp(`^${field.label.replace(/[()]/g, '\\$&')}`);
      if (field.options) {
        fireEvent.mouseDown(form.getByRole('combobox', { name: label }));
        fireEvent.click(within(screen.getByRole('listbox')).getAllByRole('option')[0]);
      } else {
        const value = field.type === 'date' ? '2026-01-05' : field.name === 'currency' ? 'KES' : '1';
        fireEvent.change(form.getByLabelText(label), { target: { value } });
      }
    }
    fireEvent.click(screen.getByRole('button', { name: 'Record' }));
    await screen.findByText('Recorded.');
    expect(api.post.mock.calls[0][0]).toBe(`/hr/employments/e1/partitions/${partition}`);
    expect(api.get.mock.calls.map(([url]) => url)).not.toContain('/hr/employments');
  });

  it('only hr.linkage.verify', async () => {
    held.ids = new Set(['hr.linkage.verify']);
    answer([choice('s1', 'Ada', null), choice('s2', 'Ben', null)]);
    expect(menuOffers()).toEqual([HREF]);
    expect(routeAdmittedByGrant(HREF, projection())).toBe(true);
    show(<EmploymentRecordsPage />);
    await pick('Staff member', 'Ada (Hill)');
    await pick(/other record of ada/i, 'Ben');
    await pick(/how it was shown/i, 'The person confirmed it.');
    fireEvent.click(screen.getByRole('button', { name: 'Propose link' }));
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    expect(api.post.mock.calls[0][0]).toBe('/hr/schools/o1/linkage-proposals');
    expect(screen.queryByText('Possible duplicates')).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Employment' })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Staff information' })).toBeNull();
  });

  it('a partition read grant alone opens no staff list', () => {
    held.ids = new Set(['hr.partition.contact.read']);
    expect(menuOffers()).toEqual([]);
    expect(routeAdmittedByGrant(HREF, projection())).toBe(false);
  });
});

describe('AS-EC-AC11 the staff record', () => {
  it('has the partition form on the first visit', async () => {
    held.ids = new Set(['hr.partition.contact.write']);
    answer([choice('s1', 'Ada', bare)]);
    show(
      <MemoryRouter initialEntries={['/staff/s1']}>
        <Routes><Route path="/staff/:id" element={<StaffDetails />} /></Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('form', { name: 'Record values' })).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/hr/employment-choices', { params: { staff_id: 's1' } });
  });
});

describe('AS-EC-AC11 long lists are read to the end', () => {
  const signal = (n: number) => ({
    left_staff_id: `a${n}`, right_staff_id: `b${n}`, left_name: `Left ${n}`, right_name: `Right ${n}`,
    matching_classes: ['name'],
  });
  const link = (n: number) => ({
    id: `l${n}`, kind: 'same_person', scope_kind: 'LEAF', left_ref: 'x', right_ref: 'y',
    left_name: `Link ${n}`, right_name: 'other', state: 'verified', created_at: null,
  });

  it('possible duplicates and recorded links', async () => {
    const page = (row: object, next: string | null, truncated = false) =>
      Promise.resolve({ data: { data: [row], meta: { limit: 25, hasMore: !!next, nextCursor: next, truncated } } });
    api.get.mockImplementation((url: string, config?: { params?: { cursor?: string } }) => {
      const cursor = config?.params?.cursor;
      if (url === '/hr/linkages/possible-duplicates')
        return cursor ? page(signal(2), null, true) : page(signal(1), 'next-signal', true);
      if (url === '/hr/linkages') return cursor ? page(link(2), null) : page(link(1), 'next-link');
      return Promise.resolve({ data: { data: [], meta: {} } });
    });
    show(<EmploymentTabsContainer staffId="s1" userId="" organizationId="o1" personName="Ada" />);
    fireEvent.click(await screen.findByRole('tab', { name: 'Linkage review' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Load more possible duplicates' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Load more recorded links' }));
    expect(await screen.findByText(/Left 2/)).toBeInTheDocument();
    expect(await screen.findByText(/Link 2/)).toBeInTheDocument();
    expect(screen.getByText(/Left 1/)).toBeInTheDocument();
    expect(screen.getByText(/Link 1/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('button', { name: /load more/i })).toBeNull());
    expect(screen.getByText(/not every staff record was compared/i)).toBeInTheDocument();
  });
});
