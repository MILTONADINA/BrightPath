/**
 * Regression for R12-06 — dead-end action buttons across 8 live support/TVET
 * role dashboards. Every previously-bare <Button> must now either be wired to
 * an observable action (tab switch / navigation / export) or be rendered
 * disabled with a "coming soon" aria-label. A test that asserts the primary
 * header controls do something (or are honestly disabled) fails against the
 * pre-fix code where they were plain no-op buttons.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';

// ─── Shared external mocks ───────────────────────────────────────────────────
const mockNavigate = vi.fn();
vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  Link: (p: Record<string, unknown>) => <a {...p} />,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
    roles: ['bursar'],
  }),
}));

// UI shim stubs — keep the real component logic (onClick/disabled wiring) but
// render plain DOM so we can query roles and observe tab switching.
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: Record<string, unknown>) => (
    <button onClick={onClick as () => void} disabled={disabled as boolean} {...props}>
      {children as React.ReactNode}
    </button>
  ),
  buttonVariants: () => '',
}));

// A controlled Tabs stub that surfaces the active value into the DOM so we can
// assert that a header "Reports/Training/Roll Call/Safety" button switched tabs.
vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, value }: Record<string, unknown>) => (
    <div data-testid="tabs" data-active={value as string}>{children as React.ReactNode}</div>
  ),
  TabsList: ({ children }: Record<string, unknown>) => <div>{children as React.ReactNode}</div>,
  TabsTrigger: ({ children }: Record<string, unknown>) => <div>{children as React.ReactNode}</div>,
  TabsContent: ({ children }: Record<string, unknown>) => <div>{children as React.ReactNode}</div>,
}));

const { passthrough } = vi.hoisted(() => {
  const r = require('react') as typeof import('react');
  return {
    passthrough:
      (tag: string) =>
      ({ children, ...p }: Record<string, unknown>) =>
        r.createElement(tag, p, children as React.ReactNode),
  };
});

vi.mock('@/components/ui/card', () => ({
  Card: passthrough('div'),
  CardContent: passthrough('div'),
  CardHeader: passthrough('div'),
  CardTitle: passthrough('h3'),
  CardDescription: passthrough('p'),
}));
vi.mock('@/components/ui/badge', () => ({ Badge: passthrough('span') }));
vi.mock('@/components/ui/progress', () => ({ Progress: passthrough('div') }));
vi.mock('@/components/ui/input', () => ({ Input: (p: Record<string, unknown>) => <input {...p} /> }));
vi.mock('@/components/ui/textarea', () => ({ Textarea: (p: Record<string, unknown>) => <textarea {...p} /> }));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: passthrough('div'),
  DialogContent: passthrough('div'),
  DialogHeader: passthrough('div'),
  DialogTitle: passthrough('h2'),
  DialogDescription: passthrough('p'),
  DialogFooter: passthrough('div'),
}));
vi.mock('@/components/ui/select', () => ({
  Select: passthrough('div'),
  SelectContent: passthrough('div'),
  SelectItem: passthrough('div'),
  SelectTrigger: passthrough('div'),
  SelectValue: passthrough('span'),
}));

// ─── Hook mocks (return empty/loaded data; mutations are inert) ───────────────
const q = (data: unknown = undefined) => ({ data, isLoading: false });
const m = () => ({ mutate: vi.fn(), isPending: false });

vi.mock('@/hooks/queries/useLibrary', () => ({
  useLibraryBooks: () => q([]),
  useLibraryStats: () => q({}),
  useLibraryBorrowings: () => q([]),
  useOverdueBooks: () => q([]),
  useReturnBook: () => m(),
}));
vi.mock('@/hooks/queries/useStudents', () => ({
  useStudents: () => q([]),
}));
vi.mock('@/hooks/useBursar', () => ({
  useBursarStats: () => q({}),
  useRecentPayments: () => q([{ id: 'p1', amount: 100, created_at: '2026-01-01', students: { first_name: 'A', last_name: 'B', admission_number: 'X1' }, payment_method: 'cash', reference_number: 'R1' }]),
  useOutstandingAccounts: () => q([]),
  useSendPaymentReminder: () => m(),
}));
vi.mock('@/hooks/useLabTech', () => ({
  useLabStats: () => q({}),
  useLabEquipment: () => q([]),
  useLabMaintenance: () => q([]),
  useLabChemicals: () => q([]),
  useUpdateEquipmentStatus: () => m(),
  useScheduleLabMaintenance: () => m(),
  useCompleteLabMaintenance: () => m(),
}));
vi.mock('@/hooks/useSports', () => ({
  useSportsStats: () => q({}),
  useSportsTeams: () => q([{ id: 't1', name: 'A', sport: 'football', category: 'u15', sports_team_members: [] }]),
  useSportsEvents: () => q([]),
  useCreateSportsEvent: () => m(),
}));
vi.mock('@/pages/alumni/directory/AlumniDirectorySearch', () => ({
  AlumniDirectorySearch: () => <div data-testid="grant-bound-directory" />,
}));
vi.mock('@/hooks/useAlumni', () => ({
  useAlumniStats: () => q({}),
  useAlumniEvents: () => q([]),
  useAlumniDonations: () => q([]),
  useCreateAlumniEvent: () => m(),
}));
// US-44.3 (commit ca3df559ba) added the ledger donation-stats query to the
// alumni dashboard; this suite's hook-stub strategy must cover it too.
vi.mock('@/hooks/queries/useDocumentsAlumni', () => ({
  useAlumniDonationStats: () => q({}),
}));
vi.mock('@/hooks/useProcurement', () => ({
  useProcurementStats: () => q({}),
  useRequisitions: () => q({ data: [], meta: { total: 0, limit: 20, hasMore: false, nextCursor: null } }),
  usePurchaseOrders: () => q([{ id: 'po1', po_number: 'PO-1', status: 'pending', order_date: '2026-01-01', total_amount: 10, suppliers: { name: 'S' } }]),
  useSuppliers: () => q([]),
  useCreateRequisition: () => m(),
  useUpdateRequisitionStatus: () => m(),
}));
vi.mock('@/hooks/useMatron', () => ({
  useMatronStats: () => q({}),
  useMatronDormitories: () => q([]),
  useWelfareRecords: () => q([]),
  useBoardingStudents: () => q([{ id: 's1', first_name: 'A', last_name: 'B', admission_number: 'X1', boarding_allocations: [] }]),
  useUpdateWelfareStatus: () => m(),
  useCreateWelfareRecord: () => m(),
}));
vi.mock('@/hooks/useTvet', () => ({
  useTVETWorkshopStats: () => q({}),
  useTVETEquipment: () => q([]),
  useLogEquipmentMaintenance: () => m(),
}));

// This suite is about button wiring, not money formatting. The bursar page
// reads the tenant's configured currency as its fallback unit, which needs a
// QueryClient; stub the hook rather than dragging a provider through every
// render() here.
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({
    config: null,
    locale: { timezone: 'Africa/Nairobi' },
    isLoading: false,
    formatCurrency: (amount: number) => `KSh ${amount.toLocaleString()}`,
  }),
}));

import LibrarianDashboard from '@/pages/support/librarian/Dashboard';
import BursarDashboard from '@/pages/support/bursar/Dashboard';
import LabDashboard from '@/pages/support/lab/Dashboard';
import SportsDashboard from '@/pages/support/sports/Dashboard';
import AlumniDashboard from '@/pages/support/alumni/Dashboard';
import ProcurementDashboard from '@/pages/support/procurement/Dashboard';
import MatronDashboard from '@/pages/support/matron/Dashboard';
import WorkshopDashboard from '@/pages/tvetadmin/workshop/Dashboard';

beforeEach(() => {
  mockNavigate.mockReset();
});

const activeTab = () => screen.getByTestId('tabs').getAttribute('data-active');

describe('R12-06: support/TVET dashboard header controls are wired (no dead buttons)', () => {
  it('librarian Reports switches to reports tab; Add Book is honestly disabled', () => {
    render(<LibrarianDashboard />);
    expect(activeTab()).toBe('catalog');
    fireEvent.click(screen.getByRole('button', { name: /^Reports$/ }));
    expect(activeTab()).toBe('reports');
    expect(screen.getByRole('button', { name: /Add Book \(coming soon\)/ })).toBeDisabled();
  });

  it('bursar Record Payment navigates to finance; Export is enabled with data', () => {
    render(<BursarDashboard />);
    fireEvent.click(screen.getByRole('button', { name: /Record Payment/ }));
    expect(mockNavigate).toHaveBeenCalledWith('/finance/payments-receipts');
    expect(screen.getByRole('button', { name: /^Export$/ })).not.toBeDisabled();
  });

  it('lab Inventory Report switches to inventory tab', () => {
    render(<LabDashboard />);
    expect(activeTab()).toBe('equipment');
    fireEvent.click(screen.getByRole('button', { name: /Inventory Report/ }));
    expect(activeTab()).toBe('inventory');
    expect(screen.getByRole('button', { name: /Safety Checklist \(coming soon\)/ })).toBeDisabled();
  });

  it('sports Training Plan switches to training tab', () => {
    render(<SportsDashboard />);
    expect(activeTab()).toBe('teams');
    fireEvent.click(screen.getByRole('button', { name: /Training Plan/ }));
    expect(activeTab()).toBe('training');
  });

  it('alumni Newsletter switches to outreach tab', () => {
    render(<AlumniDashboard />);
    expect(activeTab()).toBe('directory');
    fireEvent.click(screen.getByRole('button', { name: /Newsletter/ }));
    expect(activeTab()).toBe('outreach');
  });

  it('procurement Reports switches to analytics tab', () => {
    render(<ProcurementDashboard />);
    expect(activeTab()).toBe('requisitions');
    fireEvent.click(screen.getByRole('button', { name: /^Reports$/ }));
    expect(activeTab()).toBe('analytics');
  });

  it('matron Roll Call switches to schedule tab', () => {
    render(<MatronDashboard />);
    expect(activeTab()).toBe('dormitories');
    fireEvent.click(screen.getByRole('button', { name: /Roll Call/ }));
    expect(activeTab()).toBe('schedule');
  });

  it('workshop Safety Checklist switches to safety tab; Add Equipment is disabled', () => {
    render(<WorkshopDashboard />);
    expect(activeTab()).toBe('equipment');
    fireEvent.click(screen.getByRole('button', { name: /Safety Checklist/ }));
    expect(activeTab()).toBe('safety');
    expect(screen.getByRole('button', { name: /Add Equipment \(coming soon\)/ })).toBeDisabled();
  });
});
