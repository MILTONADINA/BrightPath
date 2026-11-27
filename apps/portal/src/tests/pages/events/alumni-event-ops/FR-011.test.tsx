/**
 * FR-011: a separately authorized decider records a reasoned, versioned
 * attendance decision from check-in evidence. Registration alone offers no
 * decision; a stale version (409 ALUMNI.VERSION.STALE) shows both versions;
 * ALUMNI.EVENT.EVIDENCE_REQUIRED is explained plainly.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { AttendanceTab } from '@/pages/events/alumni-event-ops/AttendanceTab';
import {
  CHECK_IN_ID,
  EVENT_ID,
  EVENT_VERSION,
  NO_PERMISSIONS,
  PARTICIPANT_ID,
  envelopeError,
  expectIdempotent,
  ok,
  postCall,
  renderInOps,
  setOnline,
} from './ops-harness';

const api = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

const evidence = {
  id: CHECK_IN_ID, event_id: EVENT_ID, event_version: EVENT_VERSION, occurred_at: '2026-12-01T08:30:00.000Z',
  corrects_id: null, reassessment_required: 0, derived_permissions: NO_PERMISSIONS,
};
const decision = {
  id: '99999999-9999-4999-8999-999999999999', event_id: EVENT_ID, event_version: EVENT_VERSION,
  check_in_id: CHECK_IN_ID, outcome: 'PRESENT', reason: 'Seen at the door', version: 1,
  supersedes_version: null, derived_permissions: NO_PERMISSIONS,
};

async function addAndCheckIn() {
  await userEvent.type(screen.getByLabelText('Participant registration ID'), PARTICIPANT_ID);
  await userEvent.click(screen.getByRole('button', { name: 'Add participant' }));
  await userEvent.click(screen.getByRole('button', { name: 'Record check-in' }));
  const dialog = screen.getByRole('dialog');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Record check-in' }));
  await within(dialog).findByText(/grants no media/);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
}

async function decide(reason = 'Seen at the door') {
  await userEvent.click(screen.getByRole('button', { name: 'Record attendance decision' }));
  const dialog = screen.getByRole('dialog', { name: 'Record attendance decision' });
  await userEvent.click(within(dialog).getByLabelText('Present'));
  await userEvent.type(within(dialog).getByLabelText(/^Reason/), reason);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Record decision' }));
  return dialog;
}

const BOTH = ['alumni.event.operate', 'alumni.event.attendance'] as const;

describe('FR-011 reasoned, versioned attendance decisions from evidence', () => {
  beforeEach(() => {
    api.post.mockReset();
    setOnline(true);
  });

  it('offers no decision from registration alone', async () => {
    renderInOps(<AttendanceTab />, [...BOTH]);
    await userEvent.type(screen.getByLabelText('Participant registration ID'), PARTICIPANT_ID);
    await userEvent.click(screen.getByRole('button', { name: 'Add participant' }));
    expect(screen.queryByRole('button', { name: 'Record attendance decision' })).not.toBeInTheDocument();
    expect(screen.getByText(/registration alone decides nothing/)).toBeInTheDocument();
  });

  it('records a decision resting on the evidence with reason and compare-and-set version', async () => {
    api.post.mockResolvedValueOnce(ok(evidence)).mockResolvedValueOnce(ok(decision));
    renderInOps(<AttendanceTab />, [...BOTH]);
    await addAndCheckIn();
    const dialog = await decide();
    expect(await within(dialog).findByText(/decision version 1/)).toBeInTheDocument();
    const call = postCall(api.post, 1);
    expect(call.path).toBe(`/alumni/events/${EVENT_ID}/attendance-decisions`);
    expect(call.body).toMatchObject({
      event_version: EVENT_VERSION,
      participant_id: PARTICIPANT_ID,
      check_in_id: CHECK_IN_ID,
      outcome: 'PRESENT',
      reason: 'Seen at the door',
      expected_version: 0,
    });
    expectIdempotent(api.post, 1);
  });

  it('shows both versions on a stale compare-and-set conflict', async () => {
    api.post
      .mockResolvedValueOnce(ok(evidence))
      .mockRejectedValueOnce(envelopeError('ALUMNI.VERSION.STALE', { current_version: 2 }));
    renderInOps(<AttendanceTab />, [...BOTH]);
    await addAndCheckIn();
    const dialog = await decide();
    const versions = await within(dialog).findByTestId('attendance-conflict-versions');
    expect(versions).toHaveTextContent('based on version 0');
    expect(versions).toHaveTextContent('Current version on the server: 2');
  });

  it('says plainly when the server returns no current version on conflict', async () => {
    api.post.mockResolvedValueOnce(ok(evidence)).mockRejectedValueOnce(envelopeError('ALUMNI.VERSION.STALE'));
    renderInOps(<AttendanceTab />, [...BOTH]);
    await addAndCheckIn();
    const dialog = await decide();
    expect(await within(dialog).findByTestId('attendance-conflict-versions')).toHaveTextContent(
      'not returned by the server',
    );
  });

  it('explains that evidence is required when the server refuses', async () => {
    api.post.mockResolvedValueOnce(ok(evidence)).mockRejectedValueOnce(envelopeError('ALUMNI.EVENT.EVIDENCE_REQUIRED'));
    renderInOps(<AttendanceTab />, [...BOTH]);
    await addAndCheckIn();
    const dialog = await decide();
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/Registration alone cannot decide attendance/);
  });

  it('keeps the decision action separate from the check-in capability', async () => {
    api.post.mockResolvedValueOnce(ok(evidence));
    renderInOps(<AttendanceTab />, ['alumni.event.operate']);
    await addAndCheckIn();
    expect(screen.queryByRole('button', { name: 'Record attendance decision' })).not.toBeInTheDocument();
  });
});
