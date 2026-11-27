import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const createMutateAsync = vi.fn().mockResolvedValue({});
const updateMutateAsync = vi.fn().mockResolvedValue({});

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ currency: { code: 'NGN' }, isLoading: false }),
}));

vi.mock('@/hooks/queries/useStaff', () => {
  const departments = [{ id: 'd1', name: 'Science', code: 'SCI' }];
  return {
    useCreateStaff: () => ({ mutateAsync: createMutateAsync, isPending: false }),
    useUpdateStaff: () => ({ mutateAsync: updateMutateAsync, isPending: false }),
    useDepartments: () => ({ data: departments }),
    useStaff: () => ({ data: [], isLoading: false }),
  };
});

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: { children: React.ReactNode; open: boolean }) =>
    open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
  DialogDescription: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
  DialogFooter: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="dialog-footer">{children}</div>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({
    children,
    onClick,
    disabled,
    type,
  }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button onClick={onClick} disabled={disabled} type={type}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/staff/StaffPersonalInfoSection', () => ({
  StaffPersonalInfoSection: ({
    onChange,
  }: {
    onChange: (value: Record<string, string>) => void;
  }) => (
    <div data-testid="personal-info-section">
      <button
        type="button"
        onClick={() =>
          onChange({
            full_name: 'Jane Teacher',
            email: 'jane@school.test',
            phone: '+254700000001',
            date_of_birth: '1990-05-15',
          })
        }
      >
        Fill personal
      </button>
    </div>
  ),
}));

vi.mock('@/components/staff/StaffEmploymentSection', () => ({
  StaffEmploymentSection: ({
    onChange,
    formData,
    currencyCode,
  }: {
    onChange: (value: Record<string, string>) => void;
    formData: Record<string, string>;
    currencyCode?: string;
  }) => (
    <div
      data-testid="employment-section"
      data-salary={formData.salary}
      data-currency={currencyCode}
    >
      <button
        type="button"
        onClick={() =>
          onChange({
            employee_id: 'EMP-001',
            role: 'teacher',
            department_id: 'd1',
            hire_date: '2025-01-15',
            designation: 'Senior Teacher',
            employee_type: 'full_time',
            salary: '85000.25',
          })
        }
      >
        Fill employment
      </button>
    </div>
  ),
}));

import { CreateStaffDialog } from '@/components/staff/StaffDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('CreateStaffDialog (StaffDialog)', () => {
  it('renders nothing when open=false', () => {
    const { container } = wrap(<CreateStaffDialog open={false} onOpenChange={vi.fn()} />);
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open=true', () => {
    wrap(<CreateStaffDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows "Add Staff Member" title when creating new staff', () => {
    wrap(<CreateStaffDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Add Staff Member')).toBeTruthy();
  });

  it('shows description for creating new staff', () => {
    wrap(<CreateStaffDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Add a new staff member to your school')).toBeTruthy();
  });

  it('shows "Edit Staff Member" title when editing existing staff', () => {
    const staffMember = {
      id: 's1',
      profile_id: 'p1',
      employee_id: 'emp1',
      school_id: 'sch1',
      first_name: 'John',
      last_name: 'Doe',
      email: null,
      phone: null,
      hire_date: null,
      status: null,
      created_at: '',
      updated_at: '',
      profiles: { full_name: 'John Doe', email: 'john@school.com', phone: null },
    };
    wrap(<CreateStaffDialog open={true} onOpenChange={vi.fn()} staff={staffMember} />);
    expect(screen.getByText('Edit Staff Member')).toBeTruthy();
  });

  it('shows "Update staff member information" description when editing', () => {
    const staffMember = {
      id: 's1',
      profile_id: 'p1',
      employee_id: 'emp1',
      school_id: 'sch1',
      first_name: 'John',
      last_name: 'Doe',
      email: null,
      phone: null,
      hire_date: null,
      status: null,
      created_at: '',
      updated_at: '',
      profiles: { full_name: 'John Doe', email: 'john@school.com', phone: null },
    };
    wrap(<CreateStaffDialog open={true} onOpenChange={vi.fn()} staff={staffMember} />);
    expect(screen.getByText('Update staff member information')).toBeTruthy();
  });

  it('renders personal info section', () => {
    wrap(<CreateStaffDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('personal-info-section')).toBeTruthy();
  });

  it('renders employment section', () => {
    wrap(<CreateStaffDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('employment-section')).toBeTruthy();
  });

  it('renders the Teaching Assignment info block for teacher role (assignments moved to Timetable)', () => {
    wrap(<CreateStaffDialog open={true} onOpenChange={vi.fn()} />);
    // Default role is "teacher". The old editable subjects/classes picker was
    // removed because those selections were silently discarded on save — teaching
    // assignments are now tied to Timetable schedule slots, not this form. The
    // dialog now shows a read-only explanatory block instead of the picker.
    expect(screen.getByText('Teaching Assignment')).toBeTruthy();
    expect(screen.getByText(/assigned from the Timetable/i)).toBeTruthy();
    expect(screen.getByText(/not saved from this form/i)).toBeTruthy();
  });

  it('renders Cancel button', () => {
    wrap(<CreateStaffDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('renders "Add Staff" submit button for new staff', () => {
    wrap(<CreateStaffDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Add Staff')).toBeTruthy();
  });

  it('renders "Update Staff" submit button for edit mode', () => {
    const staffMember = {
      id: 's1',
      profile_id: 'p1',
      employee_id: 'emp1',
      school_id: 'sch1',
      first_name: 'John',
      last_name: 'Doe',
      email: null,
      phone: null,
      hire_date: null,
      status: null,
      created_at: '',
      updated_at: '',
      profiles: { full_name: 'John Doe', email: 'john@school.com', phone: null },
    };
    wrap(<CreateStaffDialog open={true} onOpenChange={vi.fn()} staff={staffMember} />);
    expect(screen.getByText('Update Staff')).toBeTruthy();
  });

  it('submits a camelCase CreateStaffDto-shaped body on create (no snake_case keys)', () => {
    createMutateAsync.mockClear();
    wrap(<CreateStaffDialog open={true} onOpenChange={vi.fn()} />);
    fireEvent.click(screen.getByText('Fill personal'));
    fireEvent.click(screen.getByText('Fill employment'));
    fireEvent.click(screen.getByText('Add Staff'));

    expect(createMutateAsync).toHaveBeenCalledTimes(1);
    const body = createMutateAsync.mock.calls[0][0];
    // camelCase keys the backend CreateStaffDto whitelists
    expect(body).toHaveProperty('fullName');
    expect(body).toMatchObject({
      fullName: 'Jane Teacher',
      email: 'jane@school.test',
      role: 'teacher',
      staffNumber: 'EMP-001',
      employeeType: 'full_time',
      departmentId: 'd1',
      dateOfBirth: '1990-05-15',
    });
    expect(body).toHaveProperty('hireDate');
    expect(body.hireDate).toBe('2025-01-15');
    // snake_case keys that forbidNonWhitelisted would 400 on must NOT be present
    expect(body).not.toHaveProperty('full_name');
    expect(body).not.toHaveProperty('hire_date');
    expect(body).not.toHaveProperty('department_id');
    expect(body.departmentId).toBe('d1');
  });

  it('submits an { id, data } body on edit (not the old { staff, profile } wrapper)', () => {
    updateMutateAsync.mockClear();
    const staffMember = {
      id: 's1',
      profile_id: 'p1',
      employee_id: 'emp1',
      school_id: 'sch1',
      first_name: 'John',
      last_name: 'Doe',
      email: null,
      phone: null,
      hire_date: '2025-01-15',
      status: null,
      created_at: '',
      updated_at: '',
      designation: 'Senior Teacher',
      department_id: 'd1',
      profiles: { full_name: 'John Doe', email: 'john@school.com', phone: null },
    };
    wrap(<CreateStaffDialog open={true} onOpenChange={vi.fn()} staff={staffMember} />);
    fireEvent.click(screen.getByText('Update Staff'));

    expect(updateMutateAsync).toHaveBeenCalledTimes(1);
    const arg = updateMutateAsync.mock.calls[0][0];
    expect(arg.id).toBe('s1');
    expect(arg).toHaveProperty('data');
    expect(arg).not.toHaveProperty('staff');
    expect(arg).not.toHaveProperty('profile');
    // data carries the snake_case `staff` columns PATCH /staff/:id whitelists
    expect(arg.data.designation).toBe('Senior Teacher');
    expect(arg.data.hire_date).toBe('2025-01-15');
  });

  it('sends the department NAME (not the UUID) into staff.department on edit', () => {
    updateMutateAsync.mockClear();
    const staffMember = {
      id: 's1',
      profile_id: 'p1',
      employee_id: 'emp1',
      school_id: 'sch1',
      first_name: 'John',
      last_name: 'Doe',
      email: null,
      phone: null,
      hire_date: '2025-01-15',
      status: null,
      created_at: '',
      updated_at: '',
      designation: 'Senior Teacher',
      department_id: 'd1',
      profiles: { full_name: 'John Doe', email: 'john@school.com', phone: null },
    };
    wrap(<CreateStaffDialog open={true} onOpenChange={vi.fn()} staff={staffMember} />);
    fireEvent.click(screen.getByText('Update Staff'));

    const arg = updateMutateAsync.mock.calls[0][0];
    // staff.department is a VarChar(50) NAME column. The <Select> binds the
    // department UUID ('d1'), so the dialog must resolve it to the name ('Science')
    // before sending — never write the raw 36-char UUID into the name column.
    expect(arg.data.department).toBe('Science');
    expect(arg.data.department).not.toBe('d1');
  });

  it('hydrates exact salary and all editable canonical fields, then sends a fixed-point string', () => {
    updateMutateAsync.mockClear();
    const staff = {
      id: 's1',
      tenant_id: 't1',
      organization_id: 'o1',
      user_id: 'u1',
      staff_number: 'EMP-1',
      employee_type: 'full_time',
      designation: 'Teacher',
      department: 'Science',
      date_of_birth: '1990-05-15T00:00:00.000Z',
      gender: 'female',
      phone: '+234700000001',
      address: 'Lagos',
      emergency_contact_name: 'Ada',
      emergency_contact_phone: '+234700000002',
      hire_date: '2025-01-15T00:00:00.000Z',
      employment_status: 'active',
      salary: '1234.50',
      created_at: '',
      updated_at: '',
      profiles: { full_name: 'Jane Doe', email: 'jane@example.test' },
    } as any;
    wrap(<CreateStaffDialog open={true} onOpenChange={vi.fn()} staff={staff} />);
    const employment = screen.getByTestId('employment-section');
    expect(employment).toHaveAttribute('data-salary', '1234.50');
    expect(employment).toHaveAttribute('data-currency', 'NGN');
    fireEvent.click(screen.getByText('Fill employment'));
    fireEvent.click(screen.getByText('Update Staff'));
    expect(updateMutateAsync.mock.calls[0][0].data.salary).toBe('85000.25');
    expect(typeof updateMutateAsync.mock.calls[0][0].data.salary).toBe('string');
  });

  it('sends no date of birth on edit when the staff record has none (INV-TRUTH-040)', () => {
    updateMutateAsync.mockClear();
    const staff = {
      id: 's2',
      tenant_id: 't1',
      organization_id: 'o1',
      user_id: 'u2',
      staff_number: 'EMP-2',
      employee_type: 'full_time',
      designation: 'Teacher',
      department: null,
      date_of_birth: null,
      gender: 'not_specified',
      phone: '+234****0003',
      address: null,
      emergency_contact_name: null,
      emergency_contact_phone: null,
      hire_date: '2025-01-15T00:00:00.000Z',
      employment_status: 'active',
      salary: null,
      created_at: '',
      updated_at: '',
      profiles: { full_name: 'Sam Doe', email: 'sam@example.test' },
    } as any;
    wrap(<CreateStaffDialog open={true} onOpenChange={vi.fn()} staff={staff} />);
    fireEvent.click(screen.getByText('Update Staff'));
    const body = updateMutateAsync.mock.calls[0][0].data;
    expect(body.date_of_birth).toBeUndefined();
    expect(JSON.stringify(body)).not.toContain('1990');
  });
});
