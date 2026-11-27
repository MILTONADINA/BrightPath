/**
 * FR-010: an authorized operator records attributable check-in evidence
 * (time, version, event, participant) without deciding attendance or granting
 * consent; a correction appends with a reason and marks dependent decisions
 * for reassessment; an indeterminate attempt is reconciled with the SAME
 * intent instead of being repeated.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { AttendanceTab } from '@/pages/events/alumni-event-ops/AttendanceTab';
import {
  CHECK_IN_ID,
  CORRECTION_ID,
  EVENT_ID,
  EVENT_VERSION,
  NO_PERMISSIONS,
  PARTICIPANT_ID,
  envelopeError,
  expectIdempotent,
  expectNoAxeViolations,
  ok,
  postCall,
  renderInOps,
  setOnline,
  transportError,
} from './ops-harness';

const api = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

const evidence = {
  id: CHECK_IN_ID,
  event_id: EVENT_ID,
  event_version: EVENT_VERSION,
  occurred_at: '2026-12-01T08:30:00.000Z',
  corrects_id: null,
  reassessment_required: 0,
  derived_permissions: NO_PERMISSIONS,
};

async function addParticipant() {
  await userEvent.type(screen.getByLabelText('Participant registration ID'), PARTICIPANT_ID);
  await userEvent.click(screen.getByRole('button', { name: 'Add participant' }));
}

describe('FR-010 attributable, correctable check-in evidence', () => {
  beforeEach(() => {
    api.post.mockReset();
    setOnline(true);
  });

  it('records evidence for the exact event, version and participant and decides nothing', async () => {
    api.post.mockResolvedValueOnce(ok(evidence));
    renderInOps(<AttendanceTab />, ['alumni.event.operate']);
    await addParticipant();
    await userEvent.click(screen.getByRole('button', { name: 'Record check-in' }));
    const dialog = screen.getByRole('dialog', { name: 'Record check-in' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Record check-in' }));
    expect(await within(dialog).findByText(/grants no media, feedback or messaging permission/)).toBeInTheDocument();
    const call = postCall(api.post);
    expect(call.path).toBe(`/alumni/events/${EVENT_ID}/check-ins`);
    expect(call.body).toMatchObject({ event_version: EVENT_VERSION, participant_id: PARTICIPANT_ID });
    expect(typeof call.body.occurred_at).toBe('string');
    expect(call.body).not.toHaveProperty('outcome');
    expectIdempotent(api.post);
  });

  it('appends a reasoned correction and flags dependent decisions for reassessment', async () => {
    api.post.mockResolvedValueOnce(ok(evidence)).mockResolvedValueOnce(
      ok({ ...evidence, id: CORRECTION_ID, corrects_id: CHECK_IN_ID, reassessment_required: 1 }),
    );
    renderInOps(<AttendanceTab />, ['alumni.event.operate']);
    await addParticipant();
    await userEvent.click(screen.getByRole('button', { name: 'Record check-in' }));
    let dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Record check-in' }));
    await within(dialog).findByText(/recorded/);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));

    await userEvent.click(screen.getByRole('button', { name: 'Correct check-in' }));
    dialog = screen.getByRole('dialog', { name: 'Correct check-in' });
    const submit = within(dialog).getByRole('button', { name: 'Append correction' });
    expect(submit).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText(/Reason for correction/), 'Wrong arrival time');
    await userEvent.click(submit);
    expect(await within(dialog).findByText(/the original is kept/)).toBeInTheDocument();
    expect(within(dialog).getByText(/need reassessment/)).toBeInTheDocument();
    const call = postCall(api.post, 1);
    expect(call.path).toBe(`/alumni/events/${EVENT_ID}/check-ins/${CHECK_IN_ID}/corrections`);
    expect(call.body.reason).toBe('Wrong arrival time');
    expectIdempotent(api.post, 1);
  });

  it('reconciles an indeterminate attempt with the same intent, never a new one', async () => {
    api.post.mockRejectedValueOnce(transportError()).mockResolvedValueOnce(ok(evidence));
    renderInOps(<AttendanceTab />, ['alumni.event.operate']);
    await addParticipant();
    await userEvent.click(screen.getByRole('button', { name: 'Record check-in' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Record check-in' }));
    expect(await within(dialog).findByText(/could not confirm the outcome/)).toBeInTheDocument();
    // The form cannot be resubmitted or dismissed while the outcome is unknown.
    expect(within(dialog).getByRole('button', { name: 'Record check-in' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Close' })).toBeDisabled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Check outcome' }));
    await within(dialog).findByText(/grants no media/);
    expect(postCall(api.post, 1).body.intent_id).toBe(postCall(api.post, 0).body.intent_id);
    expect(postCall(api.post, 1).headers['Idempotency-Key']).toBe(postCall(api.post, 0).headers['Idempotency-Key']);
  });

  it('shows a revoked operator as denied with nothing changed', async () => {
    api.post.mockRejectedValueOnce(envelopeError('ALUMNI.CAPABILITY.MISSING'));
    renderInOps(<AttendanceTab />, ['alumni.event.operate']);
    await addParticipant();
    await userEvent.click(screen.getByRole('button', { name: 'Record check-in' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Record check-in' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/do not have permission/);
  });

  it('hides check-in actions without alumni.event.operate', async () => {
    renderInOps(<AttendanceTab />, ['alumni.event.attendance']);
    await addParticipant();
    expect(screen.queryByRole('button', { name: 'Record check-in' })).not.toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = renderInOps(<AttendanceTab />, ['alumni.event.operate']);
    await addParticipant();
    await expectNoAxeViolations(container);
  });
});
