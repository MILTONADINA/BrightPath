import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ExaminerAppointmentPanel } from './ExaminerAppointmentPanel';
import { APPOINTMENT, EXAMINER, MINIMISED, PROJECT, backendRefusal } from './examination-test-support';

// FR-012 (BP-BLUEPRINT-0600-001): examiner appointment is a separate,
// conflict-checked, purpose-scoped operation that exposes a minimised identity.

const { post } = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post, get: vi.fn() } }));

function fillAndAppoint() {
  fireEvent.change(screen.getByLabelText(/examiner staff id/i), { target: { value: EXAMINER } });
  fireEvent.click(screen.getByRole('button', { name: /check and appoint/i }));
  fireEvent.click(screen.getByRole('button', { name: /^appoint$/i }));
}

describe('FR-012 examiner appointment', () => {
  beforeEach(() => post.mockReset());

  it('posts a fresh intent with the same Idempotency-Key and shows only the minimised examiner', async () => {
    post.mockResolvedValueOnce({
      data: { id: APPOINTMENT, project_id: PROJECT, examiner: MINIMISED, external: false, rule_version: 3, created_at: '2026-11-12T10:00:00Z' },
    });
    const onAppointed = vi.fn();
    render(<ExaminerAppointmentPanel projectId={PROJECT} online onAppointed={onAppointed} />);
    fillAndAppoint();

    await waitFor(() => expect(screen.getByText(/appointed: conflict check passed/i)).toBeInTheDocument());
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe(`/university/research/${PROJECT}/examiners`);
    expect(body).toMatchObject({ examiner_id: EXAMINER, external: false });
    expect(body.intent_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(screen.queryByText(EXAMINER)).not.toBeInTheDocument();
    expect(screen.getByText(/examiner reference 22222222/i)).toBeInTheDocument();
    expect(onAppointed).toHaveBeenCalledWith(expect.objectContaining({ id: APPOINTMENT }));
  });

  it('shows the conflict check refusal in plain language and never shows an appointment', async () => {
    post.mockRejectedValueOnce(backendRefusal(409, 'RESEARCH.EXAMINER.NOT_ELIGIBLE'));
    render(<ExaminerAppointmentPanel projectId={PROJECT} online onAppointed={vi.fn()} />);
    fillAndAppoint();

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/cannot be appointed/i));
    expect(screen.getByRole('alert')).toHaveTextContent(/declared conflict/i);
    expect(screen.getByRole('alert')).toHaveTextContent(/req-test-1/);
    expect(screen.queryByText(/appointed: conflict check passed/i)).not.toBeInTheDocument();
  });

  it('names a conflict of interest as its own plain-language reason', async () => {
    post.mockRejectedValueOnce(backendRefusal(409, 'RESEARCH.CONFLICT.OF_INTEREST'));
    render(<ExaminerAppointmentPanel projectId={PROJECT} online onAppointed={vi.fn()} />);
    fillAndAppoint();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/conflict of interest/i));
  });

  it('shows the missing authority when the registrar capability is not granted', async () => {
    post.mockRejectedValueOnce(
      backendRefusal(403, 'RESEARCH.AUTHORITY.MISSING', { missingCapability: 'research.examiner.appoint' }),
    );
    render(<ExaminerAppointmentPanel projectId={PROJECT} online onAppointed={vi.fn()} />);
    fillAndAppoint();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/research\.examiner\.appoint/));
  });

  it('disables appointment while offline', () => {
    render(<ExaminerAppointmentPanel projectId={PROJECT} online={false} onAppointed={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/examiner staff id/i), { target: { value: EXAMINER } });
    expect(screen.getByRole('button', { name: /check and appoint/i })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });
});
