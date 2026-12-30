import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Vehicle } from '@/hooks/useTransport';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useTransport', () => ({}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea data-testid="textarea" {...props} />,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialog-content" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialog-description" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialog-header" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialog-title" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialog-footer" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="select-content" {...props}>{children}</div>,
  SelectItem: ({ children, value, ...props }: any) => <div data-testid="select-item" data-value={value} {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="select-trigger" {...props}>{children}</div>,
  SelectValue: ({ placeholder, ...props }: any) => <span data-testid="select-value" {...props}>{placeholder}</span>,
}));

import { ScheduleTripDialog } from '@/pages/support/transport/ScheduleTripDialog';

const defaultTrip = { vehicle_id: '', route_id: '', trip_date: '', purpose: '', status: 'scheduled' as const };

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ScheduleTripDialog', () => {
  it('renders no dialog and no schedule action while closed', () => {
    const { queryByTestId, queryByRole } = wrap(
      <ScheduleTripDialog
        open={false}
        onOpenChange={vi.fn()}
        newTrip={defaultTrip}
        setNewTrip={vi.fn()}
        vehicles={undefined}
        routes={undefined}
        onSchedule={vi.fn()}
        isPending={false}
      />
    );
    expect(queryByTestId('dialog')).toBeNull();
    expect(queryByRole('button')).toBeNull();
  });

  it('renders dialog content when open', () => {
    const { getAllByText } = wrap(
      <ScheduleTripDialog
        open={true}
        onOpenChange={vi.fn()}
        newTrip={defaultTrip}
        setNewTrip={vi.fn()}
        vehicles={[]}
        routes={[]}
        onSchedule={vi.fn()}
        isPending={false}
      />
    );
    expect(getAllByText('Schedule Trip').length).toBeGreaterThan(0);
  });

  it('offers a vehicle with the backend default active status', () => {
    const activeVehicle = {
      id: 'vehicle-active',
      tenant_id: 'tenant-1',
      registration_number: 'KAA 123A',
      type: 'bus',
      capacity: 40,
      // Prisma defaults transport_vehicles.status to active; filtering only for
      // "available" made this option disappear and blocked trip scheduling.
      status: 'active',
      created_at: '2026-07-26T00:00:00.000Z',
      updated_at: '2026-07-26T00:00:00.000Z',
    } as unknown as Vehicle;

    wrap(
      <ScheduleTripDialog
        open={true}
        onOpenChange={vi.fn()}
        newTrip={defaultTrip}
        setNewTrip={vi.fn()}
        vehicles={[activeVehicle]}
        routes={[]}
        onSchedule={vi.fn()}
        isPending={false}
      />
    );

    expect(screen.getByText('KAA 123A (bus)')).toBeTruthy();
  });
});
