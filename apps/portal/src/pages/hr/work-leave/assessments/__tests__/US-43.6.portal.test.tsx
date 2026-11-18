/**
 * US-43.6 (AC BP-EMPLOYMENT-TIMESHEET-APPROVE-AC-001): timesheets are approved
 * by a human, not derived. Given a disputed entry, a leave overlap and a
 * stale version: nothing self-approves, those entries need explicit review,
 * approval creates a new version, the original observations are shown as
 * kept, a stale version shows a refresh prompt and self-approval shows the
 * server's denial.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: (...a: unknown[]) => post(...a), get: vi.fn() } }));

import TimesheetApprovalPage from '../TimesheetApprovalPage';

const STAFF = '33333333-3333-4333-8333-333333333333';
const SHEET = '44444444-4444-4444-8444-444444444444';
const E_DISPUTED = '55555555-5555-4555-8555-555555555551';
const E_OVERLAP = '55555555-5555-4555-8555-555555555552';
const E_OK = '55555555-5555-4555-8555-555555555553';

const entries = [
  { id: E_DISPUTED, work_date: '2026-03-02', minutes: 0, entry_state: 'DISPUTED', observation_ids: ['o1', 'o2'], leave_request_id: null },
  { id: E_OVERLAP, work_date: '2026-03-03', minutes: 240, entry_state: 'LEAVE_OVERLAP', observation_ids: ['o3'], leave_request_id: 'l1' },
  { id: E_OK, work_date: '2026-03-04', minutes: 480, entry_state: 'OBSERVED', observation_ids: ['o4', 'o5'], leave_request_id: null },
];

const codeError = (code: string) => Object.assign(new Error(code), { response: { status: 409, data: { error: { code } } } });

async function prepareSheet(withIds = true) {
  post.mockResolvedValueOnce({
    data: { id: SHEET, current_version: 1, state: 'PREPARED', entries: withIds ? entries : entries.map(({ id: _id, ...e }) => e) },
  });
  render(<TimesheetApprovalPage />);
  fireEvent.change(screen.getByLabelText(/Staff ID/), { target: { value: STAFF } });
  fireEvent.change(screen.getByLabelText(/Period start/), { target: { value: '2026-03-01' } });
  fireEvent.change(screen.getByLabelText(/Period end/), { target: { value: '2026-03-31' } });
  fireEvent.click(screen.getByRole('button', { name: /Prepare timesheet/ }));
  await screen.findByText(/Current version 1/);
}

describe('US-43.6 timesheets are approved by a human, not derived', () => {
  beforeEach(() => post.mockReset());

  it('shows observations, disputes and leave overlap side by side and never self-approves', async () => {
    await prepareSheet();
    expect(screen.getByText('Disputed')).toBeInTheDocument();
    expect(screen.getByText('Leave overlaps observations')).toBeInTheDocument();
    expect(screen.getAllByText((_, node) => node?.textContent?.replace(/\s+/g, ' ').trim() === '2 original observations kept').length).toBeGreaterThan(0);
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][0]).toBe('/staff/timesheets');
    expect(screen.getByRole('button', { name: /Approve as version 2/ })).toBeDisabled();
  });

  it('requires explicit review of disputed and leave-overlap entries, then approval creates a new version', async () => {
    await prepareSheet();
    fireEvent.click(screen.getByLabelText('Reviewed entry for 2026-03-02'));
    expect(screen.getByRole('button', { name: /Approve as version 2/ })).toBeDisabled();
    fireEvent.click(screen.getByLabelText('Reviewed entry for 2026-03-03'));
    post.mockResolvedValueOnce({ data: { id: SHEET, version: 2, state: 'APPROVED' } });
    fireEvent.click(screen.getByRole('button', { name: /Approve as version 2/ }));
    await screen.findByText(/Approved by you as version 2\. The original observations are kept\./);
    const [path, body, config] = post.mock.calls[1];
    expect(path).toBe(`/staff/timesheets/${SHEET}/approve`);
    expect(body.expected_version).toBe(1);
    expect([...body.reviewed_entry_ids].sort()).toEqual([E_DISPUTED, E_OVERLAP].sort());
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(screen.getByText(/Current version 2/)).toBeInTheDocument();
  });

  it('shows a refresh prompt on a stale version and refreshes by replaying the original prepare intent', async () => {
    await prepareSheet();
    fireEvent.click(screen.getByLabelText('Reviewed entry for 2026-03-02'));
    fireEvent.click(screen.getByLabelText('Reviewed entry for 2026-03-03'));
    post.mockRejectedValueOnce(codeError('WORK_LEAVE.VERSION.STALE'));
    fireEvent.click(screen.getByRole('button', { name: /Approve as version 2/ }));
    await screen.findByText(/changed since you opened it/);
    post.mockResolvedValueOnce({ data: { id: SHEET, current_version: 3 } });
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await screen.findByText(/The current version is 3/);
    expect(post.mock.calls[2][0]).toBe('/staff/timesheets');
    expect(post.mock.calls[2][1].intent_id).toBe(post.mock.calls[0][1].intent_id);
    expect(screen.getByTestId('entries-unavailable')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Approve as version 4/ })).toBeDisabled();
  });

  it('shows the server denial when the requester tries to approve their own timesheet', async () => {
    await prepareSheet();
    fireEvent.click(screen.getByLabelText('Reviewed entry for 2026-03-02'));
    fireEvent.click(screen.getByLabelText('Reviewed entry for 2026-03-03'));
    post.mockRejectedValueOnce(codeError('WORK_LEAVE.SEPARATION_OF_DUTIES'));
    fireEvent.click(screen.getByRole('button', { name: /Approve as version 2/ }));
    expect(await screen.findByText(/cannot approve or correct your own timesheet/)).toBeInTheDocument();
  });

  it('keeps approval unavailable when entries needing review cannot be identified', async () => {
    await prepareSheet(false);
    expect(screen.getAllByTestId('review-unavailable')).toHaveLength(2);
    expect(screen.getByRole('button', { name: /Approve as version 2/ })).toBeDisabled();
  });

  it('renders the denied state when the operation is disabled by the release profile', async () => {
    post.mockRejectedValueOnce(codeError('RELEASE.OPERATION.DISABLED'));
    render(<TimesheetApprovalPage />);
    fireEvent.change(screen.getByLabelText(/Staff ID/), { target: { value: STAFF } });
    fireEvent.change(screen.getByLabelText(/Period start/), { target: { value: '2026-03-01' } });
    fireEvent.change(screen.getByLabelText(/Period end/), { target: { value: '2026-03-02' } });
    fireEvent.click(screen.getByRole('button', { name: /Prepare timesheet/ }));
    await waitFor(() => expect(screen.getByTestId('work-leave-denied')).toBeInTheDocument());
    expect(screen.getByText('Timesheet approval unavailable')).toBeInTheDocument();
  });
});
