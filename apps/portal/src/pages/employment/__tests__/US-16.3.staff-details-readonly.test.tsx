/**
 * US-16.3 / Screen Requirements "Staff detail": the employment status is
 * read-only and shows the current employment transition; it is never an
 * editable text box, even in edit mode, and the update payload never carries
 * employment_status, termination_date or termination_reason.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderAt } from './employmentTestUtils';
import { withoutProtectedEmploymentFields } from '../staffEmploymentFields';

const { get, post, fetchStaffById } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), fetchStaffById: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));
vi.mock('@/lib/api/staff', () => ({ fetchStaffById, updateStaff: vi.fn() }));
vi.mock('@/components/DashboardLayout', () => ({ DashboardLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
// The mount asks the caller's capability projection for the held partitions.
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted: new Set<string>() }),
}));

import StaffDetailsEdit from '../../staff/StaffDetailsEdit';

describe('US-16.3 staff details employment status is read-only', () => {
  beforeEach(() => {
    get.mockReset();
    fetchStaffById.mockResolvedValue({ id: 'staff-1', staff_number: 'S1', employment_status: 'active', designation: 'Teacher' });
    get.mockResolvedValue({ data: { id: 't1', transition_type: 'resignation', effective_date: '2026-12-31' } });
  });

  it('shows status and current transition as text, with no input, in edit mode', async () => {
    renderAt(<StaffDetailsEdit />, { path: '/staff/:id/edit', route: '/staff/staff-1/edit' });
    const field = await screen.findByTestId('employment-status-readonly');
    // A5: the disclosure read is not built, so no transition is claimed or read.
    expect(await within(field).findByText(/current transition: not available/i)).toBeInTheDocument();
    expect(within(field).queryByText(/resignation/i)).not.toBeInTheDocument();
    expect(within(field).queryByRole('textbox')).not.toBeInTheDocument();
    expect(within(field).queryByRole('combobox')).not.toBeInTheDocument();
    expect(get.mock.calls.filter(([url]) => String(url).includes('employment-transitions'))).toEqual([]);
  });

  it('shows "Not available" when the transition read is not admitted', async () => {
    get.mockRejectedValue(Object.assign(new Error('x'), { response: { status: 404, data: {} } }));
    renderAt(<StaffDetailsEdit />, { path: '/staff/:id/edit', route: '/staff/staff-1/edit' });
    const field = await screen.findByTestId('employment-status-readonly');
    expect(await within(field).findByText(/current transition: not available/i)).toBeInTheDocument();
  });

  it('strips protected employment keys from an update payload', () => {
    expect(
      withoutProtectedEmploymentFields({
        designation: 'Head',
        employment_status: 'terminated',
        termination_date: '2026-01-01',
        termination_reason: 'x',
      }),
    ).toEqual({ designation: 'Head' });
  });
});
