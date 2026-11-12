/**
 * US-86.3 (BP-BLUEPRINT-0532-AC-001): absence excuses keep protected health
 * evidence partitioned. Opening an excuse reads the operational outcome
 * only; restricted evidence is read only on an explicit reviewer action, a
 * 404 reads "Not available" without an existence leak, and a quarantined
 * upload is labelled as granting nothing.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const { post, get } = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post, get } }));

import { ExcusesPanel } from '@/pages/tertiary-attendance/casework';
import { UUID, apiError, fill } from './casework-test-utils';

const approved = {
  id: UUID.a, session_id: UUID.b, learner_id: UUID.c, outcome: 'APPROVED',
  denominator_effect: 'EXCLUDE_FROM_DENOMINATOR', decision_version: 2,
};

function openExcuse() {
  fill('Excuse reference', UUID.a);
  fireEvent.click(screen.getByRole('button', { name: 'Open an excuse' }));
}

describe('US-86.3 excuses panel', () => {
  beforeEach(() => {
    post.mockReset();
    get.mockReset();
  });

  it('shows the lecturer only the operational outcome and never fetches evidence implicitly', async () => {
    get.mockResolvedValue({ data: approved });
    render(<ExcusesPanel />);
    openExcuse();
    expect(await screen.findByText('Outcome: Approved')).toBeInTheDocument();
    expect(screen.getAllByText(/Health details stay with the authorised reviewer/).length).toBeGreaterThan(0);
    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith(`/tertiary/attendance/excuses/${UUID.a}`, undefined);
    expect(get.mock.calls.some(([path]) => String(path).endsWith('/evidence'))).toBe(false);
  });

  it('reads restricted evidence only on an explicit reviewer action and shows a 404 as "Not available"', async () => {
    get.mockResolvedValueOnce({ data: approved });
    get.mockRejectedValueOnce(apiError('TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND'));
    render(<ExcusesPanel />);
    openExcuse();
    fireEvent.click(await screen.findByRole('button', { name: 'Review restricted evidence' }));
    expect(await screen.findByTestId('excuse-evidence-unavailable')).toHaveTextContent('Not available');
    expect(get).toHaveBeenLastCalledWith(`/tertiary/attendance/excuses/${UUID.a}/evidence`, undefined);
    expect(document.body.textContent).not.toMatch(/not found|does not exist/i);
  });

  it('treats a denied evidence read the same as not-found (no existence leak)', async () => {
    get.mockResolvedValueOnce({ data: approved });
    get.mockRejectedValueOnce(apiError('TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED'));
    render(<ExcusesPanel />);
    openExcuse();
    fireEvent.click(await screen.findByRole('button', { name: 'Review restricted evidence' }));
    expect(await screen.findByTestId('excuse-evidence-unavailable')).toHaveTextContent('Not available');
  });

  it('labels a quarantined upload as granting nothing and hides its reference', async () => {
    get.mockResolvedValueOnce({ data: approved });
    get.mockResolvedValueOnce({
      data: { ...approved, evidence: [{ scan_state: 'QUARANTINED', reference: null }, { scan_state: 'CLEAN', reference: 'doc-ref-1' }] },
    });
    render(<ExcusesPanel />);
    openExcuse();
    fireEvent.click(await screen.findByRole('button', { name: 'Review restricted evidence' }));
    expect(await screen.findByText(/It grants nothing until it is cleared/)).toBeInTheDocument();
    expect(screen.getByText('doc-ref-1')).toBeInTheDocument();
  });

  it('requires the minimum reason category and sends an idempotent request', async () => {
    post.mockResolvedValue({ data: { ...approved, outcome: 'REQUESTED', decision_version: 0, denominator_effect: null } });
    render(<ExcusesPanel />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Record excuse request' })[0]);
    fill('Session reference', UUID.b);
    fill('Learner reference', UUID.c);
    fill('Approved excuse policy version', UUID.d);
    const submit = () => screen.getAllByRole('button', { name: 'Record excuse request' }).slice(-1)[0]!;
    expect(submit()).toBeDisabled();
    fill('Reason category', 'ILLNESS');
    fireEvent.click(submit());
    await screen.findByText('Outcome: Waiting for a decision');
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe('/tertiary/attendance/excuses');
    expect(body).toMatchObject({ session_id: UUID.b, learner_id: UUID.c, policy_rule_id: UUID.d, reason_category: 'ILLNESS' });
    expect(body).not.toHaveProperty('health_evidence_refs');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('decides against the current decision version (base_version)', async () => {
    get.mockResolvedValue({ data: approved });
    post.mockResolvedValue({ data: { ...approved, outcome: 'REJECTED', decision_version: 3 } });
    render(<ExcusesPanel />);
    openExcuse();
    fireEvent.click(await screen.findByRole('button', { name: 'Record decision' }));
    fireEvent.click(screen.getByLabelText('Do not approve'));
    fill('Reason', 'Evidence does not cover the session');
    fireEvent.click(screen.getAllByRole('button', { name: 'Record decision' }).slice(-1)[0]!);
    await waitFor(() => expect(post).toHaveBeenCalled());
    const [path, body] = post.mock.calls[0];
    expect(path).toBe(`/tertiary/attendance/excuses/${UUID.a}/decision`);
    expect(body).toMatchObject({ outcome: 'REJECTED', base_version: 2 });
  });

  it('explains a stale base in plain words', async () => {
    get.mockResolvedValue({ data: approved });
    post.mockRejectedValue(apiError('TERTIARY_ATTENDANCE.BASE.STALE', 'req-3'));
    render(<ExcusesPanel />);
    openExcuse();
    fireEvent.click(await screen.findByRole('button', { name: 'Record decision' }));
    fireEvent.click(screen.getByLabelText('Approve'));
    fill('Reason', 'ok');
    fireEvent.click(screen.getAllByRole('button', { name: 'Record decision' }).slice(-1)[0]!);
    expect(await screen.findByText(/Reload to see the latest version/)).toBeInTheDocument();
    expect(screen.getByText('Reference for support: req-3')).toBeInTheDocument();
  });

  it('shows "not enabled" and the empty state', async () => {
    get.mockRejectedValue(apiError('RELEASE.OPERATION.DISABLED'));
    render(<ExcusesPanel />);
    expect(screen.getByTestId('casework-empty')).toBeInTheDocument();
    openExcuse();
    expect(await screen.findByTestId('casework-not-enabled')).toBeInTheDocument();
  });
});
