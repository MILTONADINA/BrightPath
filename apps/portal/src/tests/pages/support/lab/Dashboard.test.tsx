import { describe, it, expect, vi, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
const reads = vi.hoisted(() => ({ error: null as Error | null, refetch: vi.fn() }));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry?: () => void }) => <button data-testid="read-error" onClick={retry}>Lab data unavailable</button>,
}));

vi.mock('@/hooks/useLabTech', () => ({
  useLabStats: () => ({
    ...reads,
    data: { totalEquipment: 48, operational: 44, pendingMaintenance: 3, lowStock: 2 },
    isLoading: false,
  }),
  useLabEquipment: () => ({
    ...reads,
    data: [
      {
        id: 'eq1',
        name: 'Microscope A',
        asset_code: 'LAB-001',
        status: 'operational',
        location: 'Biology Lab',
        last_maintenance: '2026-01-10',
      },
    ],
    isLoading: false,
  }),
  useLabMaintenance: () => ({
    ...reads,
    data: [
      {
        id: 'mt1',
        type: 'routine',
        description: 'Clean and calibrate',
        scheduled_date: '2026-04-20',
        status: 'pending',
        lab_equipment: { name: 'Microscope A', asset_code: 'LAB-001' },
      },
    ],
  }),
  useLabChemicals: () => ({
    ...reads,
    data: [
      {
        id: 'ch1',
        name: 'Hydrochloric Acid',
        formula: 'HCl',
        category: 'Acid',
        quantity: 5,
        unit: 'L',
        hazard_class: 'Corrosive',
        expiry_date: '2027-01-01',
      },
    ],
  }),
  useUpdateEquipmentStatus: () => ({ mutate: vi.fn(), isPending: false }),
  useScheduleLabMaintenance: () => ({ mutate: vi.fn(), isPending: false }),
  useCompleteLabMaintenance: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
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

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, type, ...props }: any) => (
    <input value={value} onChange={onChange} placeholder={placeholder} type={type} {...props} />
  ),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, placeholder, ...props }: any) => (
    <textarea value={value} onChange={onChange} placeholder={placeholder} {...props} />
  ),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => <div data-testid="select">{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: () => <span />,
}));

import LabTechnicianDashboard from '@/pages/support/lab/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

afterEach(() => {
  reads.error = null;
  reads.refetch.mockClear();
});

describe('LabTechnicianDashboard', () => {
  it('renders an outage instead of zero lab KPIs and empty inventory claims', () => {
    reads.error = new Error('lab offline');
    const { getByTestId, queryByText } = wrap(<LabTechnicianDashboard />);
    expect(getByTestId('read-error')).toBeTruthy();
    getByTestId('read-error').click();
    expect(reads.refetch).toHaveBeenCalledTimes(4);
    expect(queryByText('Total Equipment')).toBeNull();
    expect(queryByText('No pending maintenance tasks')).toBeNull();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<LabTechnicianDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders the heading', () => {
    const { getByText } = wrap(<LabTechnicianDashboard />);
    expect(getByText('Lab Technician Dashboard')).toBeTruthy();
  });

  it('renders stat card labels', () => {
    const { getByText, getAllByText } = wrap(<LabTechnicianDashboard />);
    expect(getByText('Total Equipment')).toBeTruthy();
    // "Operational" appears in stat card and as a SelectItem option
    expect(getAllByText('Operational').length).toBeGreaterThan(0);
    expect(getByText('Pending Maintenance')).toBeTruthy();
    expect(getByText('Low Stock Items')).toBeTruthy();
  });

  it('renders tabs', () => {
    const { getByTestId } = wrap(<LabTechnicianDashboard />);
    expect(getByTestId('tab-equipment')).toBeTruthy();
    expect(getByTestId('tab-maintenance')).toBeTruthy();
    expect(getByTestId('tab-inventory')).toBeTruthy();
    expect(getByTestId('tab-safety')).toBeTruthy();
  });

  it('renders equipment data', () => {
    const { getAllByText } = wrap(<LabTechnicianDashboard />);
    // Microscope A appears in equipment list and in the maintenance dialog's equipment select
    expect(getAllByText('Microscope A').length).toBeGreaterThan(0);
  });

  it('renders chemical data', () => {
    const { getByText } = wrap(<LabTechnicianDashboard />);
    expect(getByText('Hydrochloric Acid')).toBeTruthy();
  });

  it('renders Schedule Maintenance button', () => {
    const { getByText } = wrap(<LabTechnicianDashboard />);
    expect(getByText('Schedule Maintenance')).toBeTruthy();
  });

  it('renders Inventory Report button', () => {
    const { getByText } = wrap(<LabTechnicianDashboard />);
    expect(getByText('Inventory Report')).toBeTruthy();
  });
});
