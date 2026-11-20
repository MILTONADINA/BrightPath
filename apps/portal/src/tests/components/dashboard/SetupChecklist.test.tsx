import { describe, it, expect, vi, afterEach } from 'vitest';
import { render } from '@testing-library/react';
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

import { fireEvent, screen } from '@testing-library/react';
import { SetupChecklist } from '@/components/dashboard/SetupChecklist';

// --- Completion-state data source ---------------------------------------
// The checklist derives each item from the SAME endpoints the dashboard
// tiles read. Module-level state lets each test flip the wire data.

let statsResult: { data?: unknown; error?: unknown } = {};
vi.mock('@/hooks/useSchoolStats', () => ({
  useSchoolStats: () => ({
    data: statsResult.data,
    isLoading: !statsResult.data && !statsResult.error,
    error: statsResult.error ?? null,
  }),
}));

// Plain wire shapes: fee structures and academic years are arrays; integration
// settings are a safe-view object (or null when unconfigured).
let feeStructuresData: unknown = undefined;
let academicYearsData: unknown = undefined;
vi.mock('@/lib/api/financial', () => ({
  fetchFeeStructures: async () => feeStructuresData,
  fetchAcademicYears: async () => academicYearsData,
}));

let smsSettingsData: unknown = undefined;
let mpesaSettingsData: unknown = undefined;
let whatsappSettingsData: unknown = undefined;
vi.mock('@/lib/api/settings', () => ({
  fetchSmsSettings: async () => smsSettingsData,
  fetchMpesaSettings: async () => mpesaSettingsData,
  fetchWhatsappSettings: async () => whatsappSettingsData,
}));

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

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
  const setAll = () => {
    statsResult = { data: { totalStudents: 60, totalStaff: 4, totalClasses: 3, pendingInvites: 0 } };
    feeStructuresData = [{ id: 'fs1', name: 'Tuition' }];
    academicYearsData = [{ id: 'ay1', name: '2026/2027' }];
    smsSettingsData = { is_configured: false };
    mpesaSettingsData = { is_configured: true };
    whatsappSettingsData = { is_configured: false };
  };

  afterEach(() => {
    window.localStorage.removeItem('brightpath_setup_checklist');
    window.localStorage.removeItem('brightpath_setup_checklist_dismissed');
  });

  it('checks class/student/staff items from the dashboard stats endpoint', async () => {
    setAll();
    wrap(<SetupChecklist />);
    expect(await screen.findByRole('checkbox', { name: /Completion status of "Add your first class"/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Completion status of "Add students"/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Completion status of "Invite a teacher"/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Completion status of "Set up fee collection"/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Completion status of "Configure academic year"/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Completion status of "Set up integrations"/ })).toBeChecked();
    expect(screen.getByText('6 of 6 completed')).toBeTruthy();
  });

  it('counts only verifiable items and renders unknown items unchecked', async () => {
    setAll();
    // Integration settings never resolve: undeterminable from any existing
    // endpoint, so the item stays unchecked, disabled, and out of the count.
    feeStructuresData = new Promise<unknown>(() => {});
    academicYearsData = new Promise<unknown>(() => {});
    smsSettingsData = new Promise<unknown>(() => {});
    mpesaSettingsData = new Promise<unknown>(() => {});
    whatsappSettingsData = new Promise<unknown>(() => {});
    wrap(<SetupChecklist />);
    expect(await screen.findByRole('checkbox', { name: /Completion status of "Add your first class"/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Completion status of "Set up integrations"/ })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Completion status of "Set up integrations"/ })).toBeDisabled();
    // 3 verifiable items (class/staff/students from stats), 3 stuck fetching.
    expect(screen.getByText('3 of 3 completed')).toBeTruthy();
  });

  it('leaves the integrations item unchecked until a service is configured', async () => {
    setAll();
    mpesaSettingsData = { is_configured: false };
    wrap(<SetupChecklist />);
    expect(await screen.findByRole('checkbox', { name: /Completion status of "Set up integrations"/ })).not.toBeChecked();
    expect(screen.getByText('5 of 6 completed')).toBeTruthy();
  });

  it('does not offer manual completion — boxes are read-only, never user-toggled', async () => {
    setAll();
    wrap(<SetupChecklist />);
    // Wait for the data to settle; even then every box stays read-only.
    await screen.findByText('6 of 6 completed');
    const boxes = screen.getAllByRole('checkbox');
    expect(boxes).toHaveLength(6);
    // Clicking a box must not flip its state (no onChange handler is wired).
    for (const box of boxes) fireEvent.click(box);
    for (const box of boxes) expect(box).toBeChecked();
    expect(screen.getByText('6 of 6 completed')).toBeTruthy();
  });

  it('disables checkboxes whose completion is undeterminable from existing endpoints', async () => {
    setAll();
    // Fee/academic/integration fetches never resolve: those items are
    // undeterminable, so their boxes are disabled; the stats-derived ones
    // (class/staff/students) are determinable and enabled.
    feeStructuresData = new Promise<unknown>(() => {});
    academicYearsData = new Promise<unknown>(() => {});
    smsSettingsData = new Promise<unknown>(() => {});
    mpesaSettingsData = new Promise<unknown>(() => {});
    whatsappSettingsData = new Promise<unknown>(() => {});
    wrap(<SetupChecklist />);
    expect(await screen.findByText('3 of 3 completed')).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: /Completion status of "Set up fee collection"/ })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: /Completion status of "Configure academic year"/ })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: /Completion status of "Set up integrations"/ })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: /Completion status of "Add your first class"/ })).toBeEnabled();
    expect(screen.getByRole('checkbox', { name: /Completion status of "Add students"/ })).toBeEnabled();
  });

  it('marks every item unchecked while the data is still loading', async () => {
    statsResult = {};
    setAll();
    statsResult = {};
    feeStructuresData = new Promise<unknown>(() => {});
    academicYearsData = new Promise<unknown>(() => {});
    smsSettingsData = new Promise<unknown>(() => {});
    mpesaSettingsData = new Promise<unknown>(() => {});
    whatsappSettingsData = new Promise<unknown>(() => {});
    wrap(<SetupChecklist />);
    // Nothing is provable yet: 0 of 0, every box unchecked and disabled.
    expect(await screen.findByText('0 of 0 completed')).toBeTruthy();
    const boxes = screen.getAllByRole('checkbox');
    for (const box of boxes) {
      expect(box).not.toBeChecked();
      expect(box).toBeDisabled();
    }
  });
});
