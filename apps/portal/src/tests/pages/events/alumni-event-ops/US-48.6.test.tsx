/**
 * US-48.6: check-in, attendance and participation are separate decisions.
 * The operator list has separate Registered / Checked in (evidence) /
 * Attendance decision columns; correcting evidence keeps history and asks for
 * reassessment; nothing here grants survey, media or messaging permission.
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
  expectNoAxeViolations,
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
const decisionV1 = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', event_id: EVENT_ID, event_version: EVENT_VERSION,
  check_in_id: CHECK_IN_ID, outcome: 'PRESENT', reason: 'Seen', version: 1, supersedes_version: null,
  derived_permissions: NO_PERMISSIONS,
};
const correction = { ...evidence, id: CORRECTION_ID, corrects_id: CHECK_IN_ID, reassessment_required: 1 };
const decisionV2 = { ...decisionV1, id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', check_in_id: CORRECTION_ID, outcome: 'ABSENT', reason: 'Left early', version: 2, supersedes_version: 1 };

const ALL = ['alumni.event.operate', 'alumni.event.attendance'] as const;

async function submitIn(name: string, button: string, fill?: (dialog: HTMLElement) => Promise<void>) {
  await userEvent.click(screen.getByRole('button', { name }));
  const dialog = screen.getByRole('dialog');
  if (fill) await fill(dialog);
  await userEvent.click(within(dialog).getByRole('button', { name: button }));
  await within(dialog).findByText(/recorded\./);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
}

describe('US-48.6 check-in, attendance and participation are separate decisions', () => {
  beforeEach(() => {
    api.post.mockReset();
    setOnline(true);
  });

  it('shows Registered, Checked in (evidence) and Attendance decision as separate columns', async () => {
    renderInOps(<AttendanceTab />, [...ALL]);
    await userEvent.type(screen.getByLabelText('Participant registration ID'), PARTICIPANT_ID);
    await userEvent.click(screen.getByRole('button', { name: 'Add participant' }));
    const headers = screen.getAllByRole('columnheader').map((h) => h.textContent);
    expect(headers).toEqual(['Participant', 'Registered', 'Checked in (evidence)', 'Attendance decision', 'Actions']);
    expect(screen.getByText(/not available in this release/)).toBeInTheDocument();
  });

  it('checks in, decides, corrects and reassesses with history retained', async () => {
    api.post
      .mockResolvedValueOnce(ok(evidence))
      .mockResolvedValueOnce(ok(decisionV1))
      .mockResolvedValueOnce(ok(correction))
      .mockResolvedValueOnce(ok(decisionV2));
    renderInOps(<AttendanceTab />, [...ALL]);
    await userEvent.type(screen.getByLabelText('Participant registration ID'), PARTICIPANT_ID);
    await userEvent.click(screen.getByRole('button', { name: 'Add participant' }));

    await submitIn('Record check-in', 'Record check-in');
    await submitIn('Record attendance decision', 'Record decision', async (d) => {
      await userEvent.click(within(d).getByLabelText('Present'));
      await userEvent.type(within(d).getByLabelText(/^Reason/), 'Seen');
    });
    expect(screen.getByText(/Present, version 1/)).toBeInTheDocument();

    await submitIn('Correct check-in', 'Append correction', async (d) => {
      await userEvent.type(within(d).getByLabelText(/Reason for correction/), 'Wrong person scanned');
    });
    expect(screen.getByText(/1 earlier item\(s\) kept/)).toBeInTheDocument();
    expect(screen.getByText(/Evidence was corrected; reassess/)).toBeInTheDocument();

    await submitIn('Record attendance decision', 'Record decision', async (d) => {
      // The CAS version defaults to the latest decision this session saw.
      expect(within(d).getByLabelText(/Current decision version/)).toHaveValue('1');
      await userEvent.click(within(d).getByLabelText('Absent'));
      await userEvent.type(within(d).getByLabelText(/^Reason/), 'Left early');
    });
    expect(screen.getByText(/Absent, version 2/)).toBeInTheDocument();
    expect(screen.queryByText(/Evidence was corrected; reassess/)).not.toBeInTheDocument();
    expect(postCall(api.post, 3).body).toMatchObject({ check_in_id: CORRECTION_ID, expected_version: 1 });
  });

  it('never sends any media, feedback or messaging field from the attendance flow', async () => {
    api.post.mockResolvedValueOnce(ok(evidence));
    renderInOps(<AttendanceTab />, [...ALL]);
    await userEvent.type(screen.getByLabelText('Participant registration ID'), PARTICIPANT_ID);
    await userEvent.click(screen.getByRole('button', { name: 'Add participant' }));
    await submitIn('Record check-in', 'Record check-in');
    const { body } = postCall(api.post);
    for (const key of ['media', 'feedback', 'messaging', 'consent', 'audience']) expect(body).not.toHaveProperty(key);
  });

  it('has no axe violations with a populated row', async () => {
    api.post.mockResolvedValueOnce(ok(evidence));
    const { container } = renderInOps(<AttendanceTab />, [...ALL]);
    await userEvent.type(screen.getByLabelText('Participant registration ID'), PARTICIPANT_ID);
    await userEvent.click(screen.getByRole('button', { name: 'Add participant' }));
    await submitIn('Record check-in', 'Record check-in');
    await expectNoAxeViolations(container);
  });
});
