import { describe, it, expect, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', school_id: 's1', full_name: 'Test User', currency: 'KES' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' })
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useVisibility', () => ({
  useVisibility: () => ({ visibilityFlags: { canAddStaff: true, canImportStaff: true } })
}));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/lib/csvParser', () => ({ bulkImportStaff: vi.fn().mockResolvedValue({ success: 0, failed: 0, errors: [] }) }));

vi.mock('@/lib/excel-utils', () => ({ exportTemplateToExcel: vi.fn().mockResolvedValue(undefined) }));

vi.mock('@/lib/constants/roles', () => ({ STAFF_ROLE_OPTIONS: [{ value: 'teacher', label: 'Teacher' }, { value: 'admin', label: 'Admin' }] }));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: any) => <div data-testid="dashboard-layout">{children}</div>
}));

vi.mock('@/components/staff/StaffTable', () => ({
  StaffTable: () => <div data-testid="staff-table">StaffTable</div>
}));

vi.mock('@/components/staff/AddStaffDialog', () => ({
  AddStaffDialog: ({ open }: any) => <div data-testid="add-staff-dialog" data-open={String(open)}>AddStaffDialog</div>
}));

vi.mock('@/components/staff/PendingInvitationsTab', () => ({
  PendingInvitationsTab: () => <div data-testid="pending-invitations-tab">PendingInvitationsTab</div>
}));

vi.mock('@/components/quota/QuotaWarningBanner', () => ({
  QuotaWarningBanner: () => <div data-testid="quota-warning-banner">QuotaWarningBanner</div>
}));

const capturedProps: {
  onImport?: (data: unknown[]) => Promise<unknown>;
  requiredFields?: string[];
  optionalFields?: string[];
  templateData?: Array<Record<string, string>>;
  description?: string;
} = {};
vi.mock('@/components/import/ImportWizard', () => ({
  ImportWizard: (props: any) => {
    Object.assign(capturedProps, props);
    return <div data-testid="import-wizard">ImportWizard</div>;
  }
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => <button onClick={onClick} {...props}>{children}</button>
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input {...props} />
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsList: ({ children }: any) => <div data-testid="tabs-list">{children}</div>,
  TabsTrigger: ({ children, value }: any) => <button data-testid={`tab-${value}`}>{children}</button>,
  TabsContent: ({ children }: any) => <div data-testid="tabs-content">{children}</div>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
}));

import { fireEvent } from '@testing-library/react';
import { bulkImportStaff } from '@/lib/csvParser';
import StaffManagement from '@/pages/staff/StaffManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StaffManagement', () => {
  it('keeps the Add Staff dialog closed until Add Staff Member is clicked, then opens it', () => {
    const { getByText, getByTestId } = wrap(<StaffManagement />);
    expect(getByTestId('add-staff-dialog')).toHaveAttribute('data-open', 'false');
    fireEvent.click(getByText('Add Staff Member'));
    expect(getByTestId('add-staff-dialog')).toHaveAttribute('data-open', 'true');
  });

  it('renders dashboard layout', () => {
    const { getByTestId } = wrap(<StaffManagement />);
    expect(getByTestId('dashboard-layout')).toBeTruthy();
  });

  it('renders quota warning banner', () => {
    const { getByTestId } = wrap(<StaffManagement />);
    expect(getByTestId('quota-warning-banner')).toBeTruthy();
  });

  it('renders staff table', () => {
    const { getByTestId } = wrap(<StaffManagement />);
    expect(getByTestId('staff-table')).toBeTruthy();
  });

  it('renders tabs for staff management', () => {
    const { getByTestId } = wrap(<StaffManagement />);
    expect(getByTestId('tabs')).toBeTruthy();
  });

  it('passes the auth context (userId/tenantId/schoolId) to bulkImportStaff', async () => {
    (bulkImportStaff as unknown as ReturnType<typeof vi.fn>).mockClear();
    capturedProps.onImport = undefined;

    const { getByText } = wrap(<StaffManagement />);
    // Open the import dialog so ImportWizard (and its onImport prop) mounts
    fireEvent.click(getByText('Import Staff'));
    await waitFor(() => expect(capturedProps.onImport).toBeDefined());

    const rows = [{ full_name: 'A', role: 'teacher' }];
    await capturedProps.onImport!(rows);

    expect(bulkImportStaff).toHaveBeenCalledWith(rows, {
      userId: 'u1',
      tenantId: 't1',
      schoolId: 's1',
    });
  });

  it('advertises the same required fields, roles, and department cardinality the importer enforces', async () => {
    const { getByText } = wrap(<StaffManagement />);
    fireEvent.click(getByText('Import Staff'));
    await waitFor(() => expect(capturedProps.onImport).toBeDefined());

    expect(capturedProps.requiredFields).toEqual([
      'full_name',
      'email',
      'role',
      'hire_date',
    ]);
    expect(capturedProps.optionalFields).toEqual(['phone', 'department_name']);
    expect(capturedProps.description).toContain('teacher, admin');
    expect(capturedProps.templateData?.find((row) => row.role === 'hod')).toMatchObject({
      department_name: 'Science',
    });
  });
});
