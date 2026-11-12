/**
 * US-86.2 (BP-BLUEPRINT-0531-AC-001): advisory notices follow current
 * audience, channel and disclosure authority. The portal keeps delivery state
 * separate from notice state, shows denial reason code plus recovery, never
 * previews a sensitive percentage and sends every mutation idempotently.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const { post, get } = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post, get } }));

import { NoticesPanel } from '@/pages/tertiary-attendance/casework';
import { caseworkApi } from '@/lib/api/tertiary-attendance-casework-api';
import { UUID, apiError, emptyMeta, fill, label } from './casework-test-utils';

const deniedGuardian = {
  id: 'd1', channel: 'SMS', audience: 'GUARDIAN', state: 'DENIED',
  denial_code: 'guardian_relationship_absent', attempted_at: '2026-11-10T08:00:00Z',
};
const deniedSensitive = {
  id: 'd2', channel: 'EMAIL', audience: 'LEARNER', state: 'DENIED',
  denial_code: 'sensitive_on_unauthenticated_channel', attempted_at: null,
};
const delivered = { id: 'd3', channel: 'IN_APP', audience: 'LEARNER', state: 'DELIVERED', denial_code: null, attempted_at: null };

function openNotice(id = UUID.a) {
  fill('Notice reference', id);
  fireEvent.click(screen.getByRole('button', { name: 'Open an existing notice' }));
}

describe('US-86.2 notices panel', () => {
  beforeEach(() => {
    post.mockReset();
    get.mockReset();
  });

  it('sends Idempotency-Key equal to the body intent_id when issuing', async () => {
    post.mockResolvedValue({ data: { id: UUID.e } });
    await caseworkApi.issueNotice(UUID.d, {
      learner_id: UUID.a, cohort_id: UUID.b, projection_version: 'p1', policy_rule_id: UUID.c,
      wording_key: 'attendance_advisory', locale: 'en', audiences: ['LEARNER'], channels: ['IN_APP'],
      carries_sensitive_percentage: false,
    });
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe('/tertiary/attendance/notices');
    expect(body.intent_id).toBe(UUID.d);
    expect(config.headers['Idempotency-Key']).toBe(UUID.d);
  });

  it('previews each channel and withholds an attendance figure on every channel', () => {
    render(<NoticesPanel />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Issue notice' })[0]);
    fireEvent.click(screen.getByLabelText('SMS'));
    fireEvent.click(screen.getByLabelText('Wording includes an attendance figure'));
    expect(screen.getByTestId('notice-preview-IN_APP')).toBeInTheDocument();
    expect(screen.getByTestId('notice-preview-SMS')).toBeInTheDocument();
    expect(screen.getByTestId('notice-preview-withheld-SMS')).toBeInTheDocument();
    expect(screen.getByTestId('notice-preview-withheld-IN_APP')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/\d+\s*%/);
  });

  it('shows delivery state separately with denial reason code and recovery text', async () => {
    get.mockResolvedValue({ data: { data: [deniedGuardian, deniedSensitive, delivered], meta: emptyMeta } });
    render(<NoticesPanel />);
    openNotice();
    expect(await screen.findByText('Reason code: guardian_relationship_absent')).toBeInTheDocument();
    expect(screen.getByText(/The guardian link is no longer active/)).toBeInTheDocument();
    expect(screen.getByText('Reason code: sensitive_on_unauthenticated_channel')).toBeInTheDocument();
    expect(screen.getByText(/attendance figure was blocked/)).toBeInTheDocument();
    expect(screen.getByText('Delivery: Delivered')).toBeInTheDocument();
    expect(screen.getByText('A notice is not an academic decision.')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(`/tertiary/attendance/notices/${UUID.a}/deliveries`, { params: { limit: 25 } });
  });

  it('does not poll: deliveries are read once until the user asks again', async () => {
    get.mockResolvedValue({ data: { data: [delivered], meta: emptyMeta } });
    render(<NoticesPanel />);
    openNotice();
    await screen.findByText('Delivery: Delivered');
    expect(get).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Check delivery status' }));
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
  });

  it('withdraws with a reason, a typed confirmation and an idempotent intent', async () => {
    get.mockResolvedValue({ data: { data: [delivered], meta: emptyMeta } });
    post.mockResolvedValue({
      data: { id: UUID.a, learner_id: UUID.b, wording_key: 'attendance_advisory', locale: 'en', state: 'WITHDRAWN',
        corrects_id: null, deliveries: [{ ...delivered, state: 'WITHDRAWN' }], is_academic_decision: false },
    });
    render(<NoticesPanel />);
    openNotice();
    await screen.findByText('Delivery: Delivered');
    fireEvent.click(screen.getAllByRole('button', { name: 'Withdraw notice' })[0]);
    const submit = () => screen.getAllByRole('button', { name: 'Withdraw notice' }).slice(-1)[0]!;
    fill('Reason for withdrawal', 'Attendance was corrected');
    expect(submit()).toBeDisabled();
    fill('Type WITHDRAW to confirm', 'WITHDRAW');
    fireEvent.click(submit());
    await screen.findByText('Notice state: Withdrawn');
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe(`/tertiary/attendance/notices/${UUID.a}/withdrawal`);
    expect(body.reason).toBe('Attendance was corrected');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('shows "not enabled for your institution" when the release does not admit the operation', async () => {
    get.mockRejectedValue(apiError('RELEASE_AUTHORITY_UNAVAILABLE'));
    render(<NoticesPanel />);
    openNotice();
    expect(await screen.findByText('Not enabled for your institution')).toBeInTheDocument();
  });

  it('shows a non-disclosing denied state for a missing capability', async () => {
    get.mockRejectedValue(apiError('TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED'));
    render(<NoticesPanel />);
    openNotice();
    expect(await screen.findByTestId('casework-denied')).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('CAPABILITY');
  });

  it('shows a typed error with its correlation id', async () => {
    get.mockRejectedValue(apiError('SOMETHING.UNEXPECTED', 'req-9'));
    render(<NoticesPanel />);
    openNotice();
    expect(await screen.findByText('Reference for support: req-9')).toBeInTheDocument();
  });

  it('shows the empty state before any notice is open', () => {
    render(<NoticesPanel />);
    expect(screen.getByTestId('casework-empty')).toBeInTheDocument();
    expect(screen.getByLabelText(label('Notice reference'))).toBeInTheDocument();
  });
});
