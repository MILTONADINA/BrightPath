import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, act, waitFor, type RenderResult } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const navigateMock = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => navigateMock, useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

import { fireEvent } from '@testing-library/react';
import { SetupChecklist } from '@/components/dashboard/SetupChecklist';

// --- Completion-state data source ---------------------------------------
// The checklist derives each item from the SAME React Query data the
// dashboard tiles and staff page read. Module-level state lets each test
// flip the wire data; a fresh QueryClient per render means no stale state
// can leak between tests.
//
// JS detail worth knowing: an async fetcher that RESOLVES to `undefined`
// settles as a successful query with no data (undefined is not a Promise).
// Tests that need "never resolves" must assign a real pending Promise.

let statsResult: { data?: unknown; error?: unknown } = {};
vi.mock('@/hooks/useSchoolStats', () => ({
  useSchoolStats: () => ({
    data: statsResult.data,
    isPending: !statsResult.data && !statsResult.error,
    error: statsResult.error ?? null,
    isError: !!statsResult.error,
  }),
}));

// useFeeStructures / useAcademicYearsDirect read the financial API module.
let feeStructuresData: unknown = undefined;
let academicYearsData: unknown = undefined;
vi.mock('@/lib/api/financial', () => ({
  fetchFeeStructures: async () => feeStructuresData,
  fetchAcademicYears: async () => academicYearsData,
}));

// useStaffPage({ isTeachingStaff: true }) reads the staff API module; the
// pagination metadata is what proves at least one TEACHER exists. The shared
// client's response interceptor unwraps the { success, data, meta } envelope
// into a bare rows array with `meta` attached as a SIBLING (response.meta),
// so the fixture carries both shapes like the real transport does. A null
// fixture makes the fetcher reject (endpoint error → undetermined).
let staffData: unknown = null;
vi.mock('@/lib/api/staff', () => ({
  fetchStaffPage: async () => {
    if (staffData instanceof Promise) return staffData; // never resolves
    if (staffData === null) throw new Error('no staff data set');
    const raw = staffData as { data?: unknown; meta?: unknown } | null;
    const envelope = raw?.data as { data?: unknown; meta?: unknown } | undefined;
    // The fixture carries either a bare rows array or the envelope object the
    // interceptor unwraps; anything else has no rows to count.
    const rows: unknown[] = Array.isArray(raw?.data)
      ? raw.data
      : Array.isArray(envelope?.data) ? envelope.data : [];
    const meta =
      ((raw?.data as { meta?: Record<string, number> } | undefined)?.meta ??
        raw?.meta) as Record<string, number> | undefined;
    return {
      data: rows,
      meta: {
        total: meta?.total ?? rows.length,
        page: meta?.page ?? 1,
        limit: meta?.limit ?? 1,
      },
    };
  },
}));

let smsSettingsData: unknown = undefined;
let mpesaSettingsData: unknown = undefined;
let whatsappSettingsData: unknown = undefined;
vi.mock('@/lib/api/settings', () => ({
  fetchSmsSettings: async () => smsSettingsData,
  fetchMpesaSettings: async () => mpesaSettingsData,
  fetchWhatsappSettings: async () => whatsappSettingsData,
}));

let qc: QueryClient;
beforeEach(() => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
});
const wrap = (ui: React.ReactElement): RenderResult => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

// Wire fixtures for the proven (6-of-6) state.
const setAll = () => {
  statsResult = { data: { totalStudents: 60, totalStaff: 4, totalClasses: 3, pendingInvites: 0 } };
  staffData = { data: { data: [{ id: 's1' }], meta: { total: 2, page: 1, limit: 1 } } };
  feeStructuresData = [{ id: 'fs1', name: 'Tuition' }];
  academicYearsData = [{ id: 'ay1', name: '2026/2027' }];
  smsSettingsData = { is_configured: false };
  mpesaSettingsData = { is_configured: true };
  whatsappSettingsData = { is_configured: false };
};

const checkbox = (label: string) =>
  screen.getByRole('checkbox', { name: new RegExp(`Completion status of "${label}"`) });

// Let every query in the component settle (resolve or fail) before
// asserting, so assertions see the true final state, not a pending frame.
const settle = async (result: RenderResult) => {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
  // Poll briefly: a rejected query or a late settlement must not leave the
  // component mid-flight when the test asserts.
  let last = '';
  for (let i = 0; i < 20; i++) {
    const count = result.container.textContent?.match(/\d+ of \d+ completed/)?.[0] ?? '';
    if (count === last) break;
    last = count;
    await act(async () => {
      await new Promise((r) => setTimeout(r, 25));
    });
  }
};

describe('SetupChecklist', () => {
  it('renders SetupChecklist without crashing', () => {
    const { container } = wrap(<SetupChecklist />);
    expect(container).toBeTruthy();
  });

  it('navigates only to real, non-404 portal routes', () => {
    navigateMock.mockClear();
    const { getByText } = wrap(<SetupChecklist />);
    // Routes that actually exist in apps/portal/src/routes — none of the
    // previously-broken /school-admin/* or /settings/* placeholders.
    const expected: Record<string, string> = {
      'Add your first class': '/admin/classes',
      'Configure academic year': '/admin/academic-years',
      'Set up integrations': '/admin/integrations',
    };
    for (const [label, href] of Object.entries(expected)) {
      navigateMock.mockClear();
      fireEvent.click(getByText(label));
      expect(navigateMock).toHaveBeenCalledWith(href);
    }
  });

  it('does not render the removed branding item (no /settings/branding route)', () => {
    const { queryByText } = wrap(<SetupChecklist />);
    expect(queryByText('Customize school branding')).toBeNull();
  });

  it('marks Guided Setup as an explicit wizard request', () => {
    navigateMock.mockClear();
    const { getByText } = wrap(<SetupChecklist />);

    fireEvent.click(getByText('Guided Setup'));

    expect(navigateMock).toHaveBeenCalledWith('/onboarding/school-admin?guided=true');
  });
});

// --- Completion state from live data -------------------------------------
// INV-TRUTH: an item is checked only when the endpoint data proves it.

describe('SetupChecklist completion state (from real data)', () => {
  afterEach(() => {
    window.localStorage.removeItem('brightpath_setup_checklist');
    window.localStorage.removeItem('brightpath_setup_checklist_dismissed');
  });

  it('checks class/student/teacher items from the live dashboard and staff endpoints', async () => {
    setAll();
    const result = wrap(<SetupChecklist />);
    await waitFor(() => expect(result.container.textContent).toContain('6 of 6 completed'));
    expect(checkbox('Add your first class')).toBeChecked();
    expect(checkbox('Add students')).toBeChecked();
    expect(checkbox('Invite a teacher')).toBeChecked();
    expect(checkbox('Set up fee collection')).toBeChecked();
    expect(checkbox('Configure academic year')).toBeChecked();
    expect(checkbox('Set up integrations')).toBeChecked();
  });

  it('does not mark "Invite a teacher" done when the only staff row is not a teacher', async () => {
    // totalStaff=1 (an admin counts toward the analytics total) but the
    // isTeachingStaff-filtered list is empty: no TEACHER exists.
    setAll();
    statsResult = { data: { totalStudents: 60, totalStaff: 1, totalClasses: 3, pendingInvites: 0 } };
    staffData = { data: { data: [], meta: { total: 0, page: 1, limit: 1 } } };
    const result = wrap(<SetupChecklist />);
    await waitFor(() => expect(result.container.textContent).toContain('5 of 6 completed'));
    const teacherBox = checkbox('Invite a teacher');
    expect(teacherBox).not.toBeChecked();
    expect(teacherBox).toBeEnabled();
  });

  it('keeps "Invite a teacher" undetermined when the staff endpoint errors', async () => {
    setAll();
    staffData = null;
    const result = wrap(<SetupChecklist />);
    // Settled-error state: the item is undetermined (excluded), the other
    // five stay verifiable.
    await waitFor(() => expect(result.container.textContent).toContain('5 of 5 completed'));
    const teacherBox = checkbox('Invite a teacher');
    expect(teacherBox).not.toBeChecked();
    expect(teacherBox).toBeDisabled();
  });

  it('counts only verifiable items and renders unknown items unchecked', async () => {
    setAll();
    // Queries that never resolve: undeterminable from any existing
    // endpoint, so the items stay unchecked, disabled, and out of the count.
    feeStructuresData = new Promise<unknown>(() => {});
    academicYearsData = new Promise<unknown>(() => {});
    staffData = new Promise<unknown>(() => {}) as never;
    smsSettingsData = new Promise<unknown>(() => {});
    mpesaSettingsData = new Promise<unknown>(() => {});
    whatsappSettingsData = new Promise<unknown>(() => {});
    const result = wrap(<SetupChecklist />);
    await settle(result);
    expect(checkbox('Add your first class')).toBeChecked();
    expect(checkbox('Set up integrations')).not.toBeChecked();
    expect(checkbox('Set up integrations')).toBeDisabled();
    // 2 verifiable items (class/students from stats), 4 stuck fetching.
    expect(screen.getByText('2 of 2 completed')).toBeTruthy();
  });

  it('leaves the integrations item unchecked until a service is configured', async () => {
    setAll();
    mpesaSettingsData = { is_configured: false };
    const result = wrap(<SetupChecklist />);
    await waitFor(() => expect(result.container.textContent).toContain('5 of 6 completed'));
    expect(checkbox('Set up integrations')).not.toBeChecked();
  });

  it('refreshes the integrations item when a settings screen invalidates its key', async () => {
    // The M-Pesa save (useSaveMpesaSettings / MpesaIntegrationCard) invalidates
    // ['mpesa-settings']; the checklist must share that key, because the
    // production client never refetches on mount or focus.
    setAll();
    mpesaSettingsData = { is_configured: false };
    const result = wrap(<SetupChecklist />);
    await waitFor(() => expect(result.container.textContent).toContain('5 of 6 completed'));
    mpesaSettingsData = { is_configured: true };
    await act(async () => { await qc.invalidateQueries({ queryKey: ['mpesa-settings'] }); });
    await waitFor(() => expect(result.container.textContent).toContain('6 of 6 completed'));
    expect(checkbox('Set up integrations')).toBeChecked();
  });

  it('does not offer manual completion — boxes are read-only, never user-toggled', async () => {
    setAll();
    const result = wrap(<SetupChecklist />);
    // Wait for the data to settle; even then every box stays read-only.
    await waitFor(() => expect(result.container.textContent).toContain('6 of 6 completed'));
    const boxes = screen.getAllByRole('checkbox');
    expect(boxes).toHaveLength(6);
    // Clicking a box must not flip its state (no onChange handler is wired).
    for (const box of boxes) fireEvent.click(box);
    for (const box of boxes) expect(box).toBeChecked();
    expect(screen.getByText('6 of 6 completed')).toBeTruthy();
  });

  it('disables checkboxes whose completion is undeterminable from existing endpoints', async () => {
    setAll();
    // Fee/academic/staff/integration queries never resolve: those items are
    // undeterminable, so their boxes are disabled; the stats-derived ones
    // (class/students) are determinable and enabled.
    feeStructuresData = new Promise<unknown>(() => {});
    academicYearsData = new Promise<unknown>(() => {});
    staffData = new Promise<unknown>(() => {}) as never;
    smsSettingsData = new Promise<unknown>(() => {});
    mpesaSettingsData = new Promise<unknown>(() => {});
    whatsappSettingsData = new Promise<unknown>(() => {});
    const result = wrap(<SetupChecklist />);
    await settle(result);
    expect(screen.getByText('2 of 2 completed')).toBeTruthy();
    expect(checkbox('Set up fee collection')).toBeDisabled();
    expect(checkbox('Configure academic year')).toBeDisabled();
    expect(checkbox('Invite a teacher')).toBeDisabled();
    expect(checkbox('Set up integrations')).toBeDisabled();
    expect(checkbox('Add your first class')).toBeEnabled();
    expect(checkbox('Add students')).toBeEnabled();
  });

  it('marks every item unchecked while the data is still loading', async () => {
    statsResult = {};
    feeStructuresData = new Promise<unknown>(() => {});
    academicYearsData = new Promise<unknown>(() => {});
    staffData = new Promise<unknown>(() => {}) as never;
    smsSettingsData = new Promise<unknown>(() => {});
    mpesaSettingsData = new Promise<unknown>(() => {});
    whatsappSettingsData = new Promise<unknown>(() => {});
    const result = wrap(<SetupChecklist />);
    // Nothing is provable yet: 0 of 0, every box unchecked and disabled.
    await settle(result);
    expect(screen.getByText('0 of 0 completed')).toBeTruthy();
    const boxes = screen.getAllByRole('checkbox');
    for (const box of boxes) {
      expect(box).not.toBeChecked();
      expect(box).toBeDisabled();
    }
  });
});
