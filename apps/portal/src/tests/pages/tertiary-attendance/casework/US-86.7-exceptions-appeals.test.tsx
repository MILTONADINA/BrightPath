/**
 * US-86.7 (BP-BLUEPRINT-0540-AC-001): academic exceptions are bounded,
 * reasoned, expiring and appealable. The panel requires reason, evidence and
 * a future expiry, shows requester and approver separately with an expiry
 * countdown, explains separation-of-duties and expired-authority denials in
 * plain words, and files/decides appeals against a target decision version.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const { post, get } = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post, get } }));

import { ExceptionsAppealsPanel } from '@/pages/tertiary-attendance/casework';
import { UUID, apiError, fill } from './casework-test-utils';

const inTwoDays = () => new Date(Date.now() + 2 * 86_400_000 + 3_600_000).toISOString();
const exceptionView = (over: Record<string, unknown> = {}) => ({
  id: UUID.e, learner_id: UUID.a, exam_ref: UUID.b, exam_version: 1, rule_id: UUID.c, state: 'REQUESTED',
  requested_by: 'requester-1', approved_by: null, expires_at: inTwoDays(), decided_at: null, supersedes_id: null, ...over,
});

function fillRequest(expiry: string) {
  fireEvent.click(screen.getByRole('button', { name: 'Request exception' }));
  fill('Learner reference', UUID.a);
  fill('Exam reference', UUID.b);
  fill('Exam version', '1');
  fill('Eligibility rule version', UUID.c);
  fill('Approved exception policy version', UUID.d);
  fill('Reason', 'Hospital stay during the attendance window');
  fill('Evidence references (one per line, at least one)', 'ref-1\nref-2');
  fill('Expires at', expiry);
}
const submitButton = (name: string) => screen.getAllByRole('button', { name }).slice(-1)[0]!;

function decide(outcome: 'Approve' | 'Do not approve') {
  fireEvent.click(screen.getByRole('button', { name: 'Record decision' }));
  fill('Exception reference', UUID.e);
  fireEvent.click(screen.getByLabelText(outcome));
  fill('Reason', 'Checked');
  fireEvent.click(submitButton('Record decision'));
}

describe('US-86.7 exceptions and appeals panel', () => {
  beforeEach(() => {
    post.mockReset();
    get.mockReset();
  });

  it('requires a future expiry and sends reason, evidence and expiry idempotently', async () => {
    post.mockResolvedValue({ data: exceptionView() });
    render(<ExceptionsAppealsPanel />);
    fillRequest('2001-01-01T10:00');
    expect(submitButton('Request exception')).toBeDisabled();
    fill('Expires at', '2099-01-01T10:00');
    fireEvent.click(submitButton('Request exception'));
    await screen.findByTestId('exception-summary');
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe('/tertiary/attendance/exceptions');
    expect(body).toMatchObject({ reason: 'Hospital stay during the attendance window', evidence_refs: ['ref-1', 'ref-2'], exam_version: 1 });
    expect(new Date(body.expires_at).getUTCFullYear()).toBe(2099);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('shows requester and approver separately with an expiry countdown', async () => {
    post.mockResolvedValue({ data: exceptionView({ state: 'APPROVED', approved_by: 'approver-2', decided_at: new Date().toISOString() }) });
    render(<ExceptionsAppealsPanel />);
    decide('Approve');
    const summary = await screen.findByTestId('exception-summary');
    expect(within(summary).getByTestId('exception-requester')).toHaveTextContent('Requested by requester-1');
    expect(within(summary).getByTestId('exception-approver')).toHaveTextContent('Decided by approver-2');
    expect(within(summary).getByText(/Expires in 2 days/)).toBeInTheDocument();
  });

  it('marks an expired exception as giving no authority', async () => {
    post.mockResolvedValue({ data: exceptionView({ expires_at: '2001-01-01T00:00:00Z' }) });
    render(<ExceptionsAppealsPanel />);
    decide('Do not approve');
    expect(await screen.findByText(/no longer gives any authority/)).toBeInTheDocument();
  });

  it('explains a separation-of-duties denial in plain words', async () => {
    post.mockRejectedValue(apiError('TERTIARY_ATTENDANCE.SEPARATION_OF_DUTIES.VIOLATED', 'req-7'));
    render(<ExceptionsAppealsPanel />);
    decide('Approve');
    expect(await screen.findByText(/can’t decide a request you raised yourself/)).toBeInTheDocument();
    expect(screen.getByText('Reference for support: req-7')).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('SEPARATION_OF_DUTIES');
  });

  it('explains expired authority in plain words', async () => {
    post.mockRejectedValue(apiError('TERTIARY_ATTENDANCE.EXCEPTION.EXPIRED'));
    render(<ExceptionsAppealsPanel />);
    decide('Approve');
    expect(await screen.findByText(/authority for this exception has run out/)).toBeInTheDocument();
  });

  it('denies an admin title without the capability with a non-disclosing state', async () => {
    post.mockRejectedValue(apiError('TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED'));
    render(<ExceptionsAppealsPanel />);
    decide('Approve');
    expect(await screen.findByTestId('casework-denied')).toBeInTheDocument();
  });

  it('files an appeal against a target decision version', async () => {
    post.mockResolvedValue({
      data: { id: UUID.d, target_kind: 'EXCEPTION_DECISION', target_id: UUID.e, learner_id: UUID.a, status: 'OPEN', base_version: 1, outcome: null, outcome_version: 0 },
    });
    render(<ExceptionsAppealsPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'File appeal' }));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /What is being appealed/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'Exception decision' }));
    fill('Decision reference', UUID.e);
    fill('Decision version being appealed', '1');
    fill('Grounds for appeal', 'The evidence was not considered');
    fireEvent.click(submitButton('File appeal'));
    expect(await screen.findByText(/never silently becomes ineligible/)).toBeInTheDocument();
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe('/tertiary/attendance/appeals');
    expect(body).toMatchObject({ target_kind: 'EXCEPTION_DECISION', target_id: UUID.e, base_version: 1 });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('records an appeal outcome against the current outcome version and explains a stale base', async () => {
    post.mockRejectedValue(apiError('TERTIARY_ATTENDANCE.BASE.STALE'));
    render(<ExceptionsAppealsPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Record appeal outcome' }));
    fill('Appeal reference', UUID.d);
    fireEvent.click(screen.getByLabelText('Uphold'));
    fill('Reasons', 'Evidence supports the request');
    fireEvent.click(submitButton('Record appeal outcome'));
    expect(await screen.findByText(/Reload to see the latest version/)).toBeInTheDocument();
    await waitFor(() => expect(post).toHaveBeenCalled());
    const [path, body] = post.mock.calls[0];
    expect(path).toBe(`/tertiary/attendance/appeals/${UUID.d}/decision`);
    expect(body).toMatchObject({ outcome: 'UPHELD', base_version: 0 });
  });

  it('shows "not enabled for your institution" and an empty state', async () => {
    post.mockRejectedValue(apiError('RELEASE.OPERATION.DISABLED'));
    render(<ExceptionsAppealsPanel />);
    expect(screen.getByTestId('casework-empty')).toBeInTheDocument();
    decide('Approve');
    expect(await screen.findByTestId('casework-not-enabled')).toBeInTheDocument();
  });
});
