import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ReviewReceiptsPanel } from './ReviewReceiptsPanel';
import { reviewStateLabel } from './ReviewReceiptsPanel.helpers';
import { APPOINTMENT, MINIMISED, PROJECT, backendRefusal } from './examination-test-support';
import type { ResearchReviewState } from '@/lib/api/university/research-examination';

// FR-013 (BP-BLUEPRINT-0601-001): review and receipt states and deadlines are
// durable; a lost receipt or omitted viva stays visibly pending, never complete.

const { post, get } = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post, get } }));

const pending = (reason: ResearchReviewState['reason'], overdue = false): ResearchReviewState => ({
  appointment_id: APPOINTMENT,
  state: 'pending',
  reason,
  overdue,
  due_at: '2026-12-01T14:00:00.000Z',
  examiner: MINIMISED,
});

function renderPanel(online = true) {
  return render(
    <ReviewReceiptsPanel projectId={PROJECT} online={online} appointmentId={APPOINTMENT} onAppointmentIdChange={vi.fn()} />,
  );
}

describe('FR-013 review receipts and pending states', () => {
  beforeEach(() => {
    post.mockReset();
    get.mockReset();
  });

  it('maps only state completed to complete', () => {
    expect(reviewStateLabel(pending('receipt_missing')).label).toBe("Waiting for the examiner's confirmation");
    expect(reviewStateLabel(pending('viva_missing')).tone).toBe('pending');
    expect(reviewStateLabel(pending('rule_not_configured')).tone).toBe('not_configured');
    expect(reviewStateLabel(pending(undefined)).tone).toBe('pending');
    expect(reviewStateLabel({ ...pending(undefined), state: 'completed' }).label).toBe('Review completed');
  });

  it('reads the review state and shows a lost receipt as pending with its UTC due date', async () => {
    get.mockResolvedValueOnce({ data: pending('receipt_missing', true) });
    renderPanel();
    await waitFor(() => expect(screen.getByText("Waiting for the examiner's confirmation")).toBeInTheDocument());
    expect(get).toHaveBeenCalledWith(`/university/research/${PROJECT}/examiners/${APPOINTMENT}/review-state`);
    expect(screen.getByText(/overdue/i)).toBeInTheDocument();
    expect(screen.getByText(/2026-12-01 14:00 UTC/)).toBeInTheDocument();
    expect(screen.queryByText('Review completed')).not.toBeInTheDocument();
  });

  it('shows an omitted viva as pending', async () => {
    get.mockResolvedValueOnce({ data: pending('viva_missing') });
    renderPanel();
    await waitFor(() => expect(screen.getByText(/waiting for the required viva/i)).toBeInTheDocument());
  });

  it('refuses a deadline without an explicit offset and posts a receipt event with its intent', async () => {
    get.mockResolvedValueOnce({ data: pending('receipt_missing') });
    post.mockResolvedValueOnce({ data: { ...pending(undefined), state: 'completed', reason: undefined } });
    renderPanel();
    await waitFor(() => expect(get).toHaveBeenCalled());

    const due = screen.getByLabelText(/review due/i);
    fireEvent.change(due, { target: { value: '2026-12-01T17:00' } });
    expect(screen.getByRole('button', { name: /record receipt event/i })).toBeDisabled();

    fireEvent.change(due, { target: { value: '2026-12-01T17:00:00+03:00' } });
    fireEvent.click(screen.getByLabelText(/receipt is held/i));
    fireEvent.click(screen.getByLabelText(/viva the programme rule requires/i));
    fireEvent.click(screen.getByRole('button', { name: /record receipt event/i }));

    await waitFor(() => expect(screen.getByText('Review completed')).toBeInTheDocument());
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe(`/university/research/${PROJECT}/examiners/${APPOINTMENT}/receipts`);
    expect(body).toMatchObject({ due_at: '2026-12-01T17:00:00+03:00', receipt_received: true, viva_recorded: true });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('shows a load error with its correlation id', async () => {
    get.mockRejectedValueOnce(backendRefusal(404, 'NOT_FOUND', undefined, 'req-404'));
    renderPanel();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/not found/i));
    expect(screen.getByRole('alert')).toHaveTextContent('req-404');
  });

  it('does not read or write while offline', () => {
    renderPanel(false);
    expect(get).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /record receipt event/i })).toBeDisabled();
  });
});
