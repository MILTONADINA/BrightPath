import { describe, it, expect, vi, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
const reads = vi.hoisted(() => ({ error: null as Error | null, refetch: vi.fn() }));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry?: () => void }) => <button data-testid="read-error" onClick={retry}>Maintenance data unavailable</button>,
}));

vi.mock('@/hooks/useMaintenance', () => ({
  useMaintenanceStats: () => ({
    ...reads,
    data: { pending: 4, inProgress: 2, completedThisMonth: 18, urgent: 0 },
    isLoading: false,
  }),
  useMaintenanceRequests: () => ({
    ...reads,
    data: [
      {
        id: 'req1',
        title: 'Broken Window',
        category: 'structural',
        priority: 'normal',
        status: 'pending',
        location: 'Block A Room 3',
        created_at: '2026-04-01T08:00:00Z',
      },
    ],
    isLoading: false,
  }),
  useFacilities: () => ({
    ...reads,
    data: [
      { id: 'f1', name: 'Main Hall', type: 'Hall', capacity: 500, building: 'Block A' },
    ],
  }),
  useCreateMaintenanceRequest: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateMaintenanceRequestStatus: () => ({ mutate: vi.fn(), isPending: false }),
  MAINTENANCE_WRITE_AVAILABLE: true,
}));

vi.mock('@/pages/support/maintenance/WorkOrderDialog', () => ({
  WorkOrderDialog: ({ open }: any) => open ? <div data-testid="work-order-dialog" /> : null,
}));

vi.mock('@/pages/support/maintenance/MaintenanceTabContent', () => ({
  WorkOrdersTab: ({ requests }: any) => <div data-testid="work-orders-tab">{requests?.map((r: any) => <span key={r.id}>{r.title}</span>)}</div>,
  FacilitiesTab: ({ facilities }: any) => <div data-testid="facilities-tab">{facilities?.map((f: any) => <span key={f.id}>{f.name}</span>)}</div>,
  ScheduleTab: () => <div data-testid="schedule-tab">Schedule</div>,
  SuppliesTab: () => <div data-testid="supplies-tab">Supplies</div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, value, onValueChange }: any) => <div data-testid="tabs" data-value={value}>{children}</div>,
  TabsList: ({ children }: any) => <div data-testid="tabs-list">{children}</div>,
  TabsTrigger: ({ children, value }: any) => <button data-testid={`tab-${value}`}>{children}</button>,
  TabsContent: ({ children, value }: any) => <div data-testid={`tab-content-${value}`}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => <button onClick={onClick} disabled={disabled} {...props}>{children}</button>,
}));

import MaintenanceDashboard from '@/pages/support/maintenance/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

afterEach(() => {
  reads.error = null;
  reads.refetch.mockClear();
});

describe('MaintenanceDashboard', () => {
  it('renders an outage instead of zero work and empty maintenance records', () => {
    reads.error = new Error('maintenance offline');
    const { getByTestId, queryByText } = wrap(<MaintenanceDashboard />);
    expect(getByTestId('read-error')).toBeTruthy();
    getByTestId('read-error').click();
    expect(reads.refetch).toHaveBeenCalledTimes(3);
    expect(queryByText('Pending')).toBeNull();
    expect(queryByText('Broken Window')).toBeNull();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<MaintenanceDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders the heading', () => {
    const { getByText } = wrap(<MaintenanceDashboard />);
    expect(getByText('Maintenance Dashboard')).toBeTruthy();
  });

  it('renders stat card labels', () => {
    const { getByText } = wrap(<MaintenanceDashboard />);
    expect(getByText('Pending')).toBeTruthy();
    expect(getByText('In Progress')).toBeTruthy();
    expect(getByText('Completed (Month)')).toBeTruthy();
    expect(getByText('Urgent')).toBeTruthy();
  });

  it('renders tabs', () => {
    const { getByTestId } = wrap(<MaintenanceDashboard />);
    expect(getByTestId('tab-requests')).toBeTruthy();
    expect(getByTestId('tab-facilities')).toBeTruthy();
    expect(getByTestId('tab-schedule')).toBeTruthy();
    expect(getByTestId('tab-inventory')).toBeTruthy();
  });

  it('renders WorkOrdersTab with request data', () => {
    const { getByText } = wrap(<MaintenanceDashboard />);
    expect(getByText('Broken Window')).toBeTruthy();
  });

  it('renders FacilitiesTab with facility data', () => {
    const { getByText } = wrap(<MaintenanceDashboard />);
    expect(getByText('Main Hall')).toBeTruthy();
  });

  it('renders New Work Order button', () => {
    const { getByText } = wrap(<MaintenanceDashboard />);
    expect(getByText('New Work Order')).toBeTruthy();
  });

  // R17-09: the maintenance backend (controller/service/tables) now ships, so the
  // "New Work Order" control is enabled and opens the create dialog.
  it('enables "New Work Order" now that the backend write route ships', () => {
    const { getByText } = wrap(<MaintenanceDashboard />);
    const btn = getByText('New Work Order').closest('button');
    expect(btn).toBeTruthy();
    expect(btn).not.toBeDisabled();
  });

  it('does not show urgent alert when urgent is 0', () => {
    const { queryByText } = wrap(<MaintenanceDashboard />);
    expect(queryByText(/Urgent Request/)).toBeNull();
  });
});
