/**
 * US-14.5 (BP-PROGRESSION-WITHDRAW-001): withdraw learner flow. The date picker
 * is labelled with the school time zone, the reason is optional, the
 * memberships that will close and the kept-history notice are shown, the
 * confirmation restates the effect, and the result lists what the server
 * closed and kept.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
const network = vi.hoisted(() => ({ isOnline: true }));
vi.mock('@/hooks/useOffline', () => ({ useNetworkStatus: () => ({ isOnline: network.isOnline }) }));

import { WithdrawLearnerPanel } from '@/pages/enrolment-exit/WithdrawLearnerPanel';

const ENROLMENT = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
const notFound = { response: { status: 404, data: { error: { code: 'PERSISTENCE.RESOURCE.NOT_FOUND' } } } };
const exit = {
  exit_id: '11111111-2222-4333-8444-555555555555',
  enrolment_id: ENROLMENT,
  effective_at: '2026-11-09T21:00:00.000Z',
  reason_code: 'VOLUNTARY',
  reason_text: null,
  closed_memberships: [
    { membership_kind: 'enrolment', membership_id: ENROLMENT, ended_at: '2026-11-09T21:00:00.000Z' },
    { membership_kind: 'bed', membership_id: '66666666-7777-4888-8999-000000000000', ended_at: '2026-11-09T21:00:00.000Z' },
  ],
  retained_history: ['financial', 'academic', 'audit', 'obligations'],
  recorded_at: '2026-11-12T09:00:00.000Z',
};

describe('US-14.5 withdraw learner', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-12T09:00:00Z'));
    api.post.mockReset();
    api.get.mockReset();
    network.isOnline = true;
  });
  afterEach(() => vi.useRealTimers());

  it('shows the form with the school time zone, optional reason, closing memberships and kept history', async () => {
    api.get.mockRejectedValue(notFound);
    render(<WithdrawLearnerPanel enrolmentId={ENROLMENT} schoolTimeZone="Africa/Nairobi" />);
    const date = await screen.findByLabelText(/Effective date \(school time, Africa\/Nairobi\)/);
    expect(date).toHaveValue('2026-11-12');
    expect(date).toHaveAttribute('max', '2026-11-12');
    expect(screen.getByText('Reason (optional). Share only what is needed.')).toBeInTheDocument();
    expect(screen.getByText('Voluntary withdrawal')).toBeInTheDocument();
    expect(screen.getByText('The active enrolment at this school')).toBeInTheDocument();
    expect(screen.getByText('Fees, grades and records are kept.')).toBeInTheDocument();
  });

  it('confirms, posts the school-day instant with one intent id, and lists the server result', async () => {
    api.get.mockRejectedValueOnce(notFound).mockResolvedValue({ data: exit });
    api.post.mockResolvedValue({ data: exit });
    render(<WithdrawLearnerPanel enrolmentId={ENROLMENT} schoolTimeZone="Africa/Nairobi" />);
    fireEvent.change(await screen.findByLabelText(/Effective date/), { target: { value: '2026-11-10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Withdraw learner' }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('This ends the active enrolment on the date you choose. Fees, grades and records are kept.');
    expect(dialog).toHaveTextContent('Effective date: 10 November 2026');
    fireEvent.click(screen.getByRole('button', { name: 'Confirm withdrawal' }));

    expect(await screen.findByText('Learner withdrawn')).toBeInTheDocument();
    const [path, body, config] = api.post.mock.calls[0];
    expect(path).toBe(`/enrollments/${ENROLMENT}/withdraw`);
    expect(body.effective_at).toBe('2026-11-10T00:00:00+03:00');
    expect(body.reason_code).toBe('VOLUNTARY');
    expect('reason_text' in body).toBe(false);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(screen.getByText('Boarding bed')).toBeInTheDocument();
    expect(screen.getByText('Fees, invoices and payments')).toBeInTheDocument();
    expect(screen.getByText('Effective 10 November 2026')).toBeInTheDocument();
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
  });

  it('shows an already recorded exit instead of the form', async () => {
    api.get.mockResolvedValue({ data: exit });
    render(<WithdrawLearnerPanel enrolmentId={ENROLMENT} schoolTimeZone="Africa/Nairobi" />);
    expect(await screen.findByText('Learner withdrawn')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Withdraw learner' })).toBeNull();
  });

  it('retries a lost response with the same intent id and never shows success first', async () => {
    api.get.mockRejectedValue(notFound);
    api.post.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValueOnce({ data: exit });
    render(<WithdrawLearnerPanel enrolmentId={ENROLMENT} schoolTimeZone="Africa/Nairobi" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Withdraw learner' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm withdrawal' }));
    expect(await screen.findByText(/Not confirmed/)).toBeInTheDocument();
    expect(screen.queryByText('Learner withdrawn')).toBeNull();

    fireEvent.click(await screen.findByRole('button', { name: 'Withdraw learner' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm withdrawal' }));
    expect(await screen.findByText('Learner withdrawn')).toBeInTheDocument();
    expect(api.post.mock.calls[1][1].intent_id).toBe(api.post.mock.calls[0][1].intent_id);
  });

  it('refuses a future date on the school calendar', async () => {
    api.get.mockRejectedValue(notFound);
    render(<WithdrawLearnerPanel enrolmentId={ENROLMENT} schoolTimeZone="Africa/Nairobi" />);
    fireEvent.change(await screen.findByLabelText(/Effective date/), { target: { value: '2026-11-13' } });
    expect(screen.getByText(/today or earlier on the school calendar/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Withdraw learner' })).toBeDisabled();
  });

  it('keeps withdrawal disabled when the school time zone is unknown', async () => {
    api.get.mockRejectedValue(notFound);
    render(<WithdrawLearnerPanel enrolmentId={ENROLMENT} schoolTimeZone={null} />);
    expect(await screen.findByText(/school time zone is not available/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Withdraw learner' })).toBeNull();
  });

  it('shows the denied state', async () => {
    api.get.mockRejectedValue({ response: { status: 403, data: { error: { code: 'AUTH.ROLE.INSUFFICIENT' } } } });
    render(<WithdrawLearnerPanel enrolmentId={ENROLMENT} schoolTimeZone="Africa/Nairobi" />);
    expect(await screen.findByText('You do not have access to this page.')).toBeInTheDocument();
  });

  it('shows Online required and disables the form while offline', async () => {
    network.isOnline = false;
    api.get.mockRejectedValue(notFound);
    render(<WithdrawLearnerPanel enrolmentId={ENROLMENT} schoolTimeZone="Africa/Nairobi" />);
    expect(await screen.findByText('Online required')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Withdraw learner' })).toBeDisabled();
  });
});
