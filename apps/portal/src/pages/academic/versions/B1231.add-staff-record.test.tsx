/**
 * B1231-AC3 (feature 31 FR-005.b): the assignment screen offers the school
 * administrator the existing hire act (feature 17 D17-HIRE), so the staff
 * member to assign can be recorded through the product and then chosen. No id
 * is typed. A person without the role-grant operation is offered nothing.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), request: vi.fn() }));
const hire = vi.hoisted(() => ({ fetchStaffCandidates: vi.fn(), hireExistingMember: vi.fn() }));
const grants = vi.hoisted(() => ({ fetchGrants: vi.fn() }));
const admitted = vi.hoisted(() => new Set<string>());
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/lib/api/staff/hire', () => hire);
vi.mock('@/pages/admin/role-grants/grants-api', () => grants);
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'admin-1', tenant_id: 'tenant-1' }, getCurrentOrganizationId: () => null }),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: (operation: string) => admitted.has(operation),
}));

import StaffAssignmentsPage from './StaffAssignmentsPage';

const SCHOOL = '5c000000-0000-4000-8000-000000000001';
const MEMBER = '05e00000-0000-4000-8000-000000000002';
const STAFF = '5e1f000f-0000-4000-8000-000000000003';
const page = (data: unknown[]) => ({
  data: { success: true, data: { data, meta: { limit: 25, hasMore: false, nextCursor: null } } },
});

let staffRows: unknown[];

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><StaffAssignmentsPage /></QueryClientProvider>);
}

beforeEach(() => {
  vi.clearAllMocks();
  admitted.clear();
  staffRows = [];
  api.get.mockImplementation((url: string) => Promise.resolve(
    page(url === '/academic/assignments/staff-choices' ? staffRows : [])));
  grants.fetchGrants.mockResolvedValue({ data: [{ school_id: SCHOOL, state: 'ACTIVE' }], meta: {} });
  hire.fetchStaffCandidates.mockResolvedValue({ items: [{ userId: MEMBER, displayName: 'Amina Otieno' }], nextCursor: null });
  hire.hireExistingMember.mockImplementation(() => {
    staffRows = [{ id: STAFF, staff_number: 'S-1', name: 'Amina Otieno' }];
    return Promise.resolve({ staffId: STAFF, userId: MEMBER, organizationId: SCHOOL, accessGranted: false });
  });
});

describe('B1231-AC3 staff record from the assignment screen', () => {
  it('B1231-AC3: hires a chosen member at the granted school, then offers that staff record', async () => {
    admitted.add('BP-GRANT-ISSUE-001');
    const user = userEvent.setup();
    mount();
    await user.click(await screen.findByRole('button', { name: 'Add a staff record' }));
    await user.click(await screen.findByRole('radio', { name: 'Amina Otieno' }));
    await user.click(screen.getByRole('button', { name: 'Create staff record' }));
    await waitFor(() => expect(hire.hireExistingMember).toHaveBeenCalledWith(SCHOOL, MEMBER, expect.any(String)));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await user.click(screen.getByRole('combobox', { name: 'Staff member' }));
    expect(await screen.findByRole('option', { name: 'Amina Otieno (S-1)' })).toBeInTheDocument();
  });

  it('B1231-AC3: offers nothing, and reads no grant, without the role-grant operation', async () => {
    mount();
    await screen.findByText('No current assignments yet.');
    expect(screen.queryByRole('button', { name: 'Add a staff record' })).not.toBeInTheDocument();
    expect(grants.fetchGrants).not.toHaveBeenCalled();
  });

  it('B1231-AC3: a failed school read says so and retries', async () => {
    admitted.add('BP-GRANT-ISSUE-001');
    grants.fetchGrants.mockRejectedValueOnce(new Error('down'));
    const user = userEvent.setup();
    mount();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    await user.click(screen.getByRole('button', { name: 'Retry: your school' }));
    expect(await screen.findByRole('button', { name: 'Add a staff record' })).toBeInTheDocument();
  });
});
