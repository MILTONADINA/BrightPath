import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ExaminerAppointmentPanel } from './ExaminerAppointmentPanel';
import { ReviewReceiptsPanel } from './ReviewReceiptsPanel';
import { APPOINTMENT, EXAMINER, MINIMISED, PROJECT, networkLoss } from './examination-test-support';

// US-77.6 (BP-BLUEPRINT-0600-AC-001, BP-BLUEPRINT-0601-AC-001): a retry after a
// lost response resends the same intent, so one appointment remains; a lost
// examiner receipt stays pending and is never invented complete.

const { post, get } = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post, get } }));

const appointment = {
  id: APPOINTMENT,
  project_id: PROJECT,
  examiner: MINIMISED,
  external: true,
  rule_version: 1,
  created_at: '2026-11-12T10:00:00Z',
};

describe('US-77.6 idempotent examiner control', () => {
  beforeEach(() => {
    post.mockReset();
    get.mockReset();
  });

  it('locks the form after a lost response and retries with the same intent and body', async () => {
    post.mockRejectedValueOnce(networkLoss()).mockResolvedValueOnce({ data: appointment });
    render(<ExaminerAppointmentPanel projectId={PROJECT} online onAppointed={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/examiner staff id/i), { target: { value: EXAMINER } });
    fireEvent.click(screen.getByLabelText(/external examiner/i));
    fireEvent.click(screen.getByRole('button', { name: /check and appoint/i }));
    fireEvent.click(screen.getByRole('button', { name: /^appoint$/i }));

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/could not confirm/i));
    expect(screen.getByLabelText(/examiner staff id/i)).toBeDisabled();
    expect(screen.queryByText(/appointed: conflict check passed/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /retry the same request/i }));
    await waitFor(() => expect(screen.getByText(/appointed: conflict check passed/i)).toBeInTheDocument());

    expect(post).toHaveBeenCalledTimes(2);
    const [, firstBody, firstConfig] = post.mock.calls[0];
    const [, secondBody, secondConfig] = post.mock.calls[1];
    expect(secondBody).toEqual(firstBody);
    expect(secondConfig.headers['Idempotency-Key']).toBe(firstConfig.headers['Idempotency-Key']);
    expect(firstBody).toMatchObject({ examiner_id: EXAMINER, external: true });
  });

  it('uses a new intent for a new action after a definitive answer', async () => {
    post.mockResolvedValue({ data: appointment });
    render(<ExaminerAppointmentPanel projectId={PROJECT} online onAppointed={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/examiner staff id/i), { target: { value: EXAMINER } });
    for (let i = 0; i < 2; i += 1) {
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      fireEvent.click(screen.getByRole('button', { name: /check and appoint/i }));
      fireEvent.click(screen.getByRole('button', { name: /^appoint$/i }));
      await waitFor(() => expect(post).toHaveBeenCalledTimes(i + 1));
    }
    expect(post.mock.calls[0][1].intent_id).not.toBe(post.mock.calls[1][1].intent_id);
  });

  it('keeps a lost receipt pending and never shows a completed review', async () => {
    get.mockResolvedValueOnce({
      data: { appointment_id: APPOINTMENT, state: 'pending', reason: 'receipt_missing', overdue: false, due_at: null, examiner: MINIMISED },
    });
    render(
      <ReviewReceiptsPanel projectId={PROJECT} online appointmentId={APPOINTMENT} onAppointmentIdChange={vi.fn()} />,
    );
    await waitFor(() => expect(screen.getByText("Waiting for the examiner's confirmation")).toBeInTheDocument());
    expect(screen.queryByText(/review completed/i)).not.toBeInTheDocument();
    expect(screen.getByText(/no deadline recorded/i)).toBeInTheDocument();
  });
});
