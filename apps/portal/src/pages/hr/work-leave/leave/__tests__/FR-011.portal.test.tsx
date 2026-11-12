import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';

// FR-011 (BP-EMPLOYMENT-LEAVE-001): leave types, evidence and approval come from
// the school's effective policy (no universal defaults); one decision operation
// approves, partly approves or rejects with a reason. Written, not yet run.

const { get, post, online } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), online: { value: true } }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

import { getEffectiveLeavePolicy, LEAVE_POLICY_READ_ROUTE } from '@/lib/api/work-leave/leave';
import { LeaveRequestForm } from '../LeaveRequestForm';
import { LeaveDecisionDialog } from '../LeaveDecisionDialog';
import MyLeavePage from '../MyLeavePage';

const POLICY_TYPES = [
  { code: 'SCHOOL_ANNUAL', category: 'ANNUAL', half_days_allowed: true, notice_days: 5 },
  { code: 'SCHOOL_BEREAVEMENT', category: 'FAMILY', half_days_allowed: false, evidence_category: 'BEREAVEMENT', notice_days: 0 },
];
const REQUEST_ID = '11111111-1111-4111-8111-111111111111';

function chooseType(code: string) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /leave type/i }));
  fireEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: code }));
}

function setDates(start: string, end: string) {
  fireEvent.change(screen.getByLabelText(/first day/i), { target: { value: start } });
  fireEvent.change(screen.getByLabelText(/last day/i), { target: { value: end } });
}

describe('FR-011 leave policy drives the portal (no defaults)', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    online.value = true;
  });

  it('reports the policy as unavailable without calling a guessed route while none is registered', async () => {
    expect(LEAVE_POLICY_READ_ROUTE).toBeNull();
    await expect(getEffectiveLeavePolicy()).resolves.toEqual({ status: 'unavailable' });
    expect(get).not.toHaveBeenCalled();
  });

  it('My leave disables the request form and offers no invented leave type when no policy is readable', async () => {
    get.mockResolvedValue({ data: { items: [], next_cursor: null } });
    render(<MyLeavePage />);
    expect(await screen.findByText(/leave types are not available yet/i)).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /leave type/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /send request/i })).not.toBeInTheDocument();
  });

  it('offers exactly the policy types and sends intent_id with a matching Idempotency-Key', async () => {
    post.mockResolvedValue({ data: { id: REQUEST_ID, staff_id: 's', category: 'ANNUAL', start_date: '2026-04-06', end_date: '2026-04-07', state: 'REQUESTED', days: '2' } });
    const onSubmitted = vi.fn();
    render(<LeaveRequestForm leaveTypes={POLICY_TYPES} blocked={false} onSubmitted={onSubmitted} onRefusal={vi.fn()} />);
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /leave type/i }));
    const options = within(screen.getByRole('listbox')).getAllByRole('option').map((o) => o.textContent);
    expect(options).toEqual(['SCHOOL_ANNUAL', 'SCHOOL_BEREAVEMENT']);
    fireEvent.click(screen.getByRole('option', { name: 'SCHOOL_ANNUAL' }));
    setDates('2026-04-06', '2026-04-07');
    fireEvent.click(screen.getByRole('button', { name: /send request/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe('/staff/leave/versioned-requests');
    expect(body).toMatchObject({ leave_type_code: 'SCHOOL_ANNUAL', start_date: '2026-04-06', end_date: '2026-04-07' });
    expect(body.intent_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(body).not.toHaveProperty('days');
    expect(body).not.toHaveProperty('leave_days_default');
    expect(onSubmitted).toHaveBeenCalled();
  });

  it('evidence is a typed reference with the policy category, or omitted for "I will provide this to HR"; never a URL', async () => {
    post.mockResolvedValue({ data: { id: REQUEST_ID, staff_id: 's', category: 'FAMILY', start_date: '2026-04-06', end_date: '2026-04-06', state: 'REQUESTED', days: '1' } });
    render(<LeaveRequestForm leaveTypes={POLICY_TYPES} blocked={false} onSubmitted={vi.fn()} onRefusal={vi.fn()} />);
    chooseType('SCHOOL_BEREAVEMENT');
    setDates('2026-04-06', '2026-04-06');
    expect(screen.getByLabelText(/i will provide this to hr/i)).toBeChecked();
    expect(screen.queryByLabelText(/upload/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /send request/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][1]).not.toHaveProperty('evidence');

    chooseType('SCHOOL_BEREAVEMENT');
    setDates('2026-04-08', '2026-04-08');
    fireEvent.click(screen.getByLabelText(/i have a reference number/i));
    fireEvent.change(screen.getByLabelText(/evidence reference/i), { target: { value: 'https://x.test/a' } });
    expect(screen.getByRole('button', { name: /send request/i })).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/evidence reference/i), { target: { value: 'HR-PAPER-2026-0042' } });
    fireEvent.click(screen.getByRole('button', { name: /send request/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    const body = post.mock.calls[1][1];
    expect(body.evidence).toEqual({ category: 'BEREAVEMENT', evidence_ref: 'HR-PAPER-2026-0042' });
    expect(JSON.stringify(body)).not.toContain('supporting_document_url');
  });

  it('half day is offered only when the policy type allows it on a single day', () => {
    render(<LeaveRequestForm leaveTypes={POLICY_TYPES} blocked={false} onSubmitted={vi.fn()} onRefusal={vi.fn()} />);
    chooseType('SCHOOL_BEREAVEMENT');
    setDates('2026-04-06', '2026-04-06');
    expect(screen.queryByLabelText(/half day/i)).not.toBeInTheDocument();
    chooseType('SCHOOL_ANNUAL');
    expect(screen.getByLabelText(/half day/i)).toBeInTheDocument();
  });

  it('the one decision operation partly approves with exact days and a required reason', async () => {
    post.mockResolvedValue({ data: { id: 'd', leave_request_id: REQUEST_ID, request_version: 3, outcome: 'PARTLY_APPROVED', approved_days: '1.50', reason: 'Cover', appeal_of_id: null, decided_at: '2026-04-01T00:00:00Z' } });
    const onDecided = vi.fn();
    const request = { id: REQUEST_ID, staff_id: 's', category: 'ANNUAL', start_date: '2026-04-06', end_date: '2026-04-08', state: 'REQUESTED', days: '3', version: 3 };
    render(<LeaveDecisionDialog request={request} blocked={false} onClose={vi.fn()} onDecided={onDecided} onRefusal={vi.fn()} />);
    fireEvent.click(screen.getByLabelText(/approve part of it/i));
    fireEvent.change(screen.getByLabelText(/days approved/i), { target: { value: '1.5' } });
    expect(screen.getByRole('button', { name: /record decision/i })).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/^reason/i), { target: { value: 'Cover needed on the last day' } });
    fireEvent.click(screen.getByRole('button', { name: /record decision/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe(`/staff/leave/versioned-requests/${REQUEST_ID}/decisions`);
    expect(body).toMatchObject({ outcome: 'PARTLY_APPROVED', approved_days: '1.5', expected_version: 3, reason: 'Cover needed on the last day' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(onDecided).toHaveBeenCalled();
  });
});
