import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...props }: any) => <button {...props}>{children}</button> }));
vi.mock('@/components/ui/input', () => ({ Input: (props: any) => <input {...props} /> }));
vi.mock('@/components/ui/label', () => ({ Label: ({ children, ...props }: any) => <label {...props}>{children}</label> }));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="dialog-title">{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/alert-dialog', () => ({
  AlertDialog: ({ children, open }: any) => open ? <div data-testid="alert-dialog">{children}</div> : null,
  AlertDialogContent: ({ children }: any) => <div>{children}</div>,
  AlertDialogHeader: ({ children }: any) => <div>{children}</div>,
  AlertDialogTitle: ({ children }: any) => <div>{children}</div>,
  AlertDialogDescription: ({ children }: any) => <div>{children}</div>,
  AlertDialogFooter: ({ children }: any) => <div>{children}</div>,
  AlertDialogCancel: ({ children }: any) => <button>{children}</button>,
  AlertDialogAction: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

import { RouteFormDialog, DeleteRouteDialog } from '@/pages/admin/TransportVehicleTab';
import type { RouteFormData } from '@/pages/admin/hooks/useTransportManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultRouteForm: RouteFormData = {
  route_name: '',
  description: '',
  vehicle_registration: '',
  capacity: 40,
  driver_name: '',
  driver_phone: '',
  monthly_fee: '',
};

describe('RouteFormDialog', () => {
  it('renders nothing when closed', () => {
    const { queryByTestId } = wrap(
      <RouteFormDialog
        isOpen={false}
        onOpenChange={vi.fn()}
        editingRouteId={null}
        routeForm={defaultRouteForm}
        setRouteForm={vi.fn()}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
        isSubmitting={false}
      />
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('shows Create New Route title when no editingRouteId', () => {
    const { getByTestId } = wrap(
      <RouteFormDialog
        isOpen={true}
        onOpenChange={vi.fn()}
        editingRouteId={null}
        routeForm={defaultRouteForm}
        setRouteForm={vi.fn()}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
        isSubmitting={false}
      />
    );
    expect(getByTestId('dialog-title').textContent).toBe('Create New Route');
  });

  it('labels the route fee with the authoritative currency prop', () => {
    const { getByText, queryByText } = wrap(
      <RouteFormDialog
        isOpen={true}
        onOpenChange={vi.fn()}
        editingRouteId={null}
        routeForm={defaultRouteForm}
        setRouteForm={vi.fn()}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
        isSubmitting={false}
        currency="RWF"
      />
    );
    expect(getByText('Monthly Fee (RWF)')).toBeTruthy();
    expect(queryByText(/Monthly Fee \(KES\)/)).toBeNull();
  });

  it('shows Edit Route title when editingRouteId is set', () => {
    const { getByTestId } = wrap(
      <RouteFormDialog
        isOpen={true}
        onOpenChange={vi.fn()}
        editingRouteId="r1"
        routeForm={defaultRouteForm}
        setRouteForm={vi.fn()}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
        isSubmitting={false}
      />
    );
    expect(getByTestId('dialog-title').textContent).toBe('Edit Route');
  });

  // Regression: the form must carry DTO-aligned field names (route_name /
  // vehicle_registration) so create/edit payloads pass CreateRouteDto /
  // UpdateRouteDto under the global ValidationPipe (whitelist +
  // forbidNonWhitelisted). Legacy name/vehicle_number keys 400'd every save.
  it('binds the route name input to routeForm.route_name and edits it via that key', () => {
    const setRouteForm = vi.fn();
    const { container } = wrap(
      <RouteFormDialog
        isOpen={true}
        onOpenChange={vi.fn()}
        editingRouteId={null}
        routeForm={{ ...defaultRouteForm, route_name: 'Westlands Route', vehicle_registration: 'KAA 123B' }}
        setRouteForm={setRouteForm}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
        isSubmitting={false}
      />
    );
    const nameInput = container.querySelector('#name') as HTMLInputElement;
    const vehicleInput = container.querySelector('#vehicle') as HTMLInputElement;
    expect(nameInput.value).toBe('Westlands Route');
    expect(vehicleInput.value).toBe('KAA 123B');

    fireEvent.change(nameInput, { target: { value: 'New Name' } });
    fireEvent.change(vehicleInput, { target: { value: 'KBB 456C' } });
    // setRouteForm is called with the DTO keys route_name/vehicle_registration, never legacy name/vehicle_number.
    const calledKeys = setRouteForm.mock.calls.flatMap((c) => Object.keys(c[0]));
    expect(calledKeys).toContain('route_name');
    expect(calledKeys).toContain('vehicle_registration');
    expect(calledKeys).not.toContain('name');
    expect(calledKeys).not.toContain('vehicle_number');
  });

  it('disables submit when route_name is empty and enables it when set', () => {
    const { getByText, rerender } = wrap(
      <RouteFormDialog
        isOpen={true}
        onOpenChange={vi.fn()}
        editingRouteId={null}
        routeForm={defaultRouteForm}
        setRouteForm={vi.fn()}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
        isSubmitting={false}
      />
    );
    expect((getByText('Create Route').closest('button') as HTMLButtonElement).disabled).toBe(true);

    rerender(
      <QueryClientProvider client={qc}><MemoryRouter>
        <RouteFormDialog
          isOpen={true}
          onOpenChange={vi.fn()}
          editingRouteId={null}
          routeForm={{ ...defaultRouteForm, route_name: 'Route A' }}
          setRouteForm={vi.fn()}
          onSubmit={vi.fn()}
          onCancel={vi.fn()}
          isSubmitting={false}
        />
      </MemoryRouter></QueryClientProvider>
    );
    expect((getByText('Create Route').closest('button') as HTMLButtonElement).disabled).toBe(false);
  });
});

describe('DeleteRouteDialog', () => {
  it('renders nothing when closed', () => {
    const { queryByTestId } = wrap(
      <DeleteRouteDialog open={false} onOpenChange={vi.fn()} onConfirm={vi.fn()} isPending={false} />
    );
    expect(queryByTestId('alert-dialog')).toBeNull();
  });

  it('renders when open', () => {
    const { getByTestId } = wrap(
      <DeleteRouteDialog open={true} onOpenChange={vi.fn()} onConfirm={vi.fn()} isPending={false} />
    );
    expect(getByTestId('alert-dialog')).toBeTruthy();
  });

  it('shows Delete text when not pending', () => {
    const { getByText } = wrap(
      <DeleteRouteDialog open={true} onOpenChange={vi.fn()} onConfirm={vi.fn()} isPending={false} />
    );
    expect(getByText('Delete')).toBeTruthy();
  });

  it('shows Deleting... when pending', () => {
    const { getByText } = wrap(
      <DeleteRouteDialog open={true} onOpenChange={vi.fn()} onConfirm={vi.fn()} isPending={true} />
    );
    expect(getByText('Deleting...')).toBeTruthy();
  });
});
