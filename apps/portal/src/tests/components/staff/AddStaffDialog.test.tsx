import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  checkQuota: vi.fn().mockResolvedValue({ allowed: true }),
  createStaff: vi.fn(),
  toast: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', school_id: 's1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/hooks/useDepartments', () => ({
  useDepartments: () => ({ data: [{ id: 'd1', name: 'Science', code: 'SCI' }], isLoading: false }),
}));

vi.mock('@/hooks/queries/useStaff', () => ({
  useCreateStaff: () => ({ mutate: mocks.createStaff, isPending: false }),
  useUpdateStaff: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDepartments: () => ({ data: [], isLoading: false }),
  useStaff: () => ({ data: [], isLoading: false }),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mocks.toast }),
}));

vi.mock('@/hooks/useQuotaCheck', () => ({
  useQuotaCheck: () => ({ checkQuota: mocks.checkQuota, isChecking: false }),
  QUOTA_KEYS: { MAX_STAFF: 'max_staff' },
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: { children: React.ReactNode; open: boolean }) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: { children: React.ReactNode }) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
  DialogDescription: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
}));

vi.mock('@/components/ui/form', () => ({
  Form: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  FormField: ({ render: renderProp, control, name }: { render: (args: { field: { onChange: () => void; value: string; name: string } }) => React.ReactNode; control: unknown; name: string }) =>
    renderProp({ field: { onChange: vi.fn(), value: '', name } }),
  FormItem: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  FormLabel: ({ children }: { children: React.ReactNode }) => <label>{children}</label>,
  FormControl: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  FormMessage: () => null,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button onClick={onClick} disabled={disabled} type={type}>{children}</button>
  ),
}));

vi.mock('@/components/staff/AddStaffFormFields', () => ({
  AddStaffFormFields: ({ form }: { form: { setValue: (name: string, value: string) => void } }) => (
    <div data-testid="add-staff-form-fields">
      <button
        type="button"
        onClick={() => {
          form.setValue('full_name', 'Jane Teacher');
          form.setValue('email', 'jane.teacher@school.test');
          form.setValue('phone', '+254700000001');
          form.setValue('role', 'teacher');
          form.setValue('hire_date', '2025-01-15');
        }}
      >
        Fill valid staff
      </button>
    </div>
  ),
}));

import { AddStaffDialog } from '@/components/staff/AddStaffDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('AddStaffDialog', () => {
  it('renders nothing when open=false', () => {
    const { container } = wrap(<AddStaffDialog open={false} onOpenChange={vi.fn()} />);
    expect(container.ownerDocument.querySelector('[role="dialog"]')).toBeNull();
  });

  it('renders dialog when open=true', () => {
    wrap(<AddStaffDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('shows the Add Staff Member title', () => {
    wrap(<AddStaffDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Add Staff Member')).toBeTruthy();
  });

  it('shows the invitation description', () => {
    wrap(<AddStaffDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText(/secure email link.*creates their password/i)).toBeTruthy();
  });

  it('renders the form fields component', () => {
    wrap(<AddStaffDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('add-staff-form-fields')).toBeTruthy();
  });

  it('renders Cancel button', () => {
    wrap(<AddStaffDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('renders Create & Invite button', () => {
    wrap(<AddStaffDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Create & Invite')).toBeTruthy();
  });

  it('submits exactly one canonical staff provisioning request', async () => {
    mocks.createStaff.mockClear();
    mocks.checkQuota.mockClear();
    wrap(<AddStaffDialog open={true} onOpenChange={vi.fn()} />);

    fireEvent.click(screen.getByText('Fill valid staff'));
    fireEvent.click(screen.getByText('Create & Invite'));

    await waitFor(() => expect(mocks.createStaff).toHaveBeenCalledTimes(1));
    expect(mocks.createStaff).toHaveBeenCalledWith(
      {
        fullName: 'Jane Teacher',
        email: 'jane.teacher@school.test',
        phone: '+254700000001',
        designation: 'teacher',
        role: 'teacher',
        departmentId: undefined,
        hireDate: '2025-01-15',
      },
      expect.objectContaining({
        onSuccess: expect.any(Function),
        onError: expect.any(Function),
      }),
    );
  });
});
