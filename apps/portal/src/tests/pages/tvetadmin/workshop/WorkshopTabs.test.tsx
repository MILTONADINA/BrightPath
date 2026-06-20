import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() }
}));

vi.mock('@/hooks/useTvet', () => ({}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea data-testid="textarea" {...props} />
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>
}));

import { MaintenanceTab, UsageTab, SafetyTab, MaintenanceDialog } from '@/pages/tvetadmin/workshop/WorkshopTabs';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MaintenanceTab', () => {
  it('renders without crashing with no maintenance due', () => {
    const { container } = wrap(
      <MaintenanceTab maintenanceDue={[]} onLogMaintenance={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('shows all-up-to-date message when no maintenance due', () => {
    const { getByText } = wrap(
      <MaintenanceTab maintenanceDue={[]} onLogMaintenance={vi.fn()} />
    );
    expect(getByText('All equipment is up to date!')).toBeTruthy();
  });

  it('renders maintenance items when provided', () => {
    const items = [{
      id: 'eq1',
      name: 'Drill Press',
      next_maintenance_date: '2026-01-01',
      last_maintenance_date: null,
      equipment_code: 'DP-001',
      category: 'power-tools',
      status: 'available',
      condition: 'fair',
      location: 'Bay 1',
      brand: 'DeWalt',
      model: 'DW-500',
    }];
    const { getByText } = wrap(
      <MaintenanceTab maintenanceDue={items as any} onLogMaintenance={vi.fn()} />
    );
    expect(getByText('Drill Press')).toBeTruthy();
  });
});

describe('UsageTab', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<UsageTab />);
    expect(container).toBeTruthy();
  });

  it('shows usage log tracking active text', () => {
    const { getByText } = wrap(<UsageTab />);
    expect(getByText('Usage log tracking active')).toBeTruthy();
  });
});

describe('SafetyTab', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<SafetyTab />);
    expect(container).toBeTruthy();
  });

  it('renders safety checklist items', () => {
    const { getByText } = wrap(<SafetyTab />);
    expect(getByText('Fire extinguishers accessible and charged')).toBeTruthy();
  });

  it('renders as a static informational checklist with no broken submit affordance', () => {
    const { queryByText, getByText } = wrap(<SafetyTab />);
    expect(queryByText('Submit Daily Safety Check')).toBeNull();
    expect(getByText(/Digital sign-off tracking is coming soon/)).toBeTruthy();
  });
});

describe('MaintenanceDialog', () => {
  it('renders without crashing when closed', () => {
    const { container } = wrap(
      <MaintenanceDialog
        open={false}
        onOpenChange={vi.fn()}
        equipmentName="Lathe"
        notes=""
        onNotesChange={vi.fn()}
        onConfirm={vi.fn()}
        isPending={false}
      />
    );
    expect(container).toBeTruthy();
  });

  it('renders dialog when open', () => {
    const { getByTestId } = wrap(
      <MaintenanceDialog
        open={true}
        onOpenChange={vi.fn()}
        equipmentName="Lathe"
        notes=""
        onNotesChange={vi.fn()}
        onConfirm={vi.fn()}
        isPending={false}
      />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('shows Log Maintenance button when not pending', () => {
    const { getAllByTestId } = wrap(
      <MaintenanceDialog
        open={true}
        onOpenChange={vi.fn()}
        equipmentName="Lathe"
        notes=""
        onNotesChange={vi.fn()}
        onConfirm={vi.fn()}
        isPending={false}
      />
    );
    const buttons = getAllByTestId('button');
    const logBtn = buttons.find((b) => b.textContent === 'Log Maintenance');
    expect(logBtn).toBeTruthy();
  });
});
