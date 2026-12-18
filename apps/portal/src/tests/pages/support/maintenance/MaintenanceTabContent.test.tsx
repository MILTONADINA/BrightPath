import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: any) => <div data-testid="tabs">{children}</div>,
  TabsList: ({ children }: any) => <div>{children}</div>,
  TabsTrigger: ({ children, value }: any) => <button data-testid={`tab-${value}`}>{children}</button>,
  TabsContent: ({ children, value }: any) => <div data-testid={`tab-content-${value}`}>{children}</div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => <button onClick={onClick} disabled={disabled} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

import {
  WorkOrdersTab,
  FacilitiesTab,
  ScheduleTab,
  SuppliesTab,
} from '@/pages/support/maintenance/MaintenanceTabContent';
import {
  getStatusBadge,
  getPriorityBadge,
  getCategoryIcon,
} from '@/pages/support/maintenance/MaintenanceTabContent.helpers';
import type { MaintenanceRequest, Facility } from '@/hooks/useMaintenance';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const sampleRequest: MaintenanceRequest = {
  id: 'req1',
  tenant_id: 't1',
  updated_at: '2026-04-01T08:00:00Z',
  title: 'Leaking Roof',
  category: 'structural',
  priority: 'urgent',
  status: 'pending',
  location: 'Block B',
  created_at: '2026-04-01T08:00:00Z',
};

const sampleFacility: Facility = {
  id: 'f1',
  tenant_id: 't1',
  status: 'active',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  name: 'Science Block',
  type: 'Academic Block',
  capacity: 200,
  building: 'Block C',
};

describe('WorkOrdersTab', () => {
  it('renders loading state', () => {
    const { getByText } = wrap(
      <WorkOrdersTab requests={undefined} requestsLoading={true} onUpdateStatus={vi.fn()} />
    );
    expect(getByText('Loading requests...')).toBeTruthy();
  });

  it('renders empty state', () => {
    const { getByText } = wrap(
      <WorkOrdersTab requests={[]} requestsLoading={false} onUpdateStatus={vi.fn()} />
    );
    expect(getByText('No pending work orders')).toBeTruthy();
  });

  it('renders request title', () => {
    const { getByText } = wrap(
      <WorkOrdersTab requests={[sampleRequest]} requestsLoading={false} onUpdateStatus={vi.fn()} />
    );
    expect(getByText('Leaking Roof')).toBeTruthy();
  });

  it('renders Start Work button for pending request', () => {
    const { getByText } = wrap(
      <WorkOrdersTab requests={[sampleRequest]} requestsLoading={false} onUpdateStatus={vi.fn()} />
    );
    expect(getByText('Start Work')).toBeTruthy();
  });

  it('renders Complete button for in_progress request', () => {
    const inProgressReq: MaintenanceRequest = { ...sampleRequest, status: 'in_progress' };
    const { getByText } = wrap(
      <WorkOrdersTab requests={[inProgressReq]} requestsLoading={false} onUpdateStatus={vi.fn()} />
    );
    expect(getByText('Complete')).toBeTruthy();
  });
});

describe('FacilitiesTab', () => {
  it('renders empty state', () => {
    const { getByText } = wrap(<FacilitiesTab facilities={[]} />);
    expect(getByText('No facilities registered')).toBeTruthy();
  });

  it('renders facility name', () => {
    const { getByText } = wrap(<FacilitiesTab facilities={[sampleFacility]} />);
    expect(getByText('Science Block')).toBeTruthy();
  });

  it('renders facility type', () => {
    const { getByText } = wrap(<FacilitiesTab facilities={[sampleFacility]} />);
    expect(getByText('Academic Block')).toBeTruthy();
  });

  it('disables the not-yet-implemented Inspect/History buttons with a coming-soon affordance', () => {
    const { getByLabelText } = wrap(<FacilitiesTab facilities={[sampleFacility]} />);
    const inspect = getByLabelText('Inspect (coming soon)') as HTMLButtonElement;
    const history = getByLabelText('History (coming soon)') as HTMLButtonElement;
    expect(inspect.disabled).toBe(true);
    expect(history.disabled).toBe(true);
  });
});

describe('ScheduleTab', () => {
  it('renders an empty-state placeholder instead of fabricated rows', () => {
    const { getByText, queryByText } = wrap(<ScheduleTab />);
    expect(getByText('Preventive Maintenance Schedule')).toBeTruthy();
    expect(getByText('No preventive maintenance scheduled')).toBeTruthy();
    expect(getByText('Recurring maintenance scheduling coming soon')).toBeTruthy();
    // The previously hardcoded placeholder rows must no longer be present.
    expect(queryByText('HVAC Filter Replacement')).toBeNull();
  });
});

describe('SuppliesTab', () => {
  it('renders supplies options', () => {
    const { getByText } = wrap(<SuppliesTab />);
    expect(getByText('Maintenance Supplies')).toBeTruthy();
    expect(getByText('Tools Inventory')).toBeTruthy();
  });

  it('disables the not-yet-implemented inventory buttons with a coming-soon affordance', () => {
    const { getByLabelText } = wrap(<SuppliesTab />);
    const tools = getByLabelText('Tools Inventory (coming soon)') as HTMLButtonElement;
    const electrical = getByLabelText('Electrical Supplies (coming soon)') as HTMLButtonElement;
    const plumbing = getByLabelText('Plumbing Supplies (coming soon)') as HTMLButtonElement;
    expect(tools.disabled).toBe(true);
    expect(electrical.disabled).toBe(true);
    expect(plumbing.disabled).toBe(true);
  });
});

describe('helper functions', () => {
  it('getStatusBadge returns element for completed', () => {
    const { getByText } = render(<>{getStatusBadge('completed')}</>);
    expect(getByText('Completed')).toBeTruthy();
  });

  it('getPriorityBadge returns element for urgent', () => {
    const { getByText } = render(<>{getPriorityBadge('urgent')}</>);
    expect(getByText('Urgent')).toBeTruthy();
  });

  it('getCategoryIcon maps electrical to the lightbulb icon and unknown categories to the construction icon', () => {
    const { container, unmount } = render(<>{getCategoryIcon('electrical')}</>);
    expect(container.querySelector('svg')).toHaveAttribute('data-testid', 'LightbulbIcon');
    unmount();
    const other = render(<>{getCategoryIcon('gardening')}</>);
    expect(other.container.querySelector('svg')).toHaveAttribute('data-testid', 'ConstructionIcon');
  });

  it('getCategoryIcon renders a real icon for plumbing (no ReferenceError)', () => {
    const { container } = render(<>{getCategoryIcon('plumbing')}</>);
    expect(container.querySelector('svg')).toBeTruthy();
  });

  it('getCategoryIcon renders a real icon for hvac (no ReferenceError)', () => {
    const { container } = render(<>{getCategoryIcon('hvac')}</>);
    expect(container.querySelector('svg')).toBeTruthy();
  });
});

describe('WorkOrdersTab category rendering', () => {
  it('renders a plumbing work order without crashing', () => {
    const plumbingReq: MaintenanceRequest = { ...sampleRequest, category: 'plumbing' };
    const { getByText } = wrap(
      <WorkOrdersTab requests={[plumbingReq]} requestsLoading={false} onUpdateStatus={vi.fn()} />
    );
    expect(getByText('Leaking Roof')).toBeTruthy();
  });

  it('renders an hvac work order without crashing', () => {
    const hvacReq = { ...sampleRequest, category: 'hvac' };
    const { getByText } = wrap(
      <WorkOrdersTab requests={[hvacReq]} requestsLoading={false} onUpdateStatus={vi.fn()} />
    );
    expect(getByText('Leaking Roof')).toBeTruthy();
  });
});
