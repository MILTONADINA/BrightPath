// US-45.4 (AC BP-BLUEPRINT-0717-AC-001): mentor relationships are consented,
// explainable and human-reviewed. Portal half of the acceptance scenario:
// the algorithmic proposal alone creates nothing, a conflicted proposal is
// blocked in review, the checklist is always present, an approved
// relationship is bounded, and "Report a concern" is always visible.
// Authored, not run this round (owner order 2026-11-10).

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const h = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), online: { value: true } }));
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => h.get(...a), post: (...a: unknown[]) => h.post(...a) },
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => h.online.value }));

import {
  REL_ID,
  fillReview,
  httpError,
  proposalRow,
  relationshipRow,
  renderDetail,
  renderQueue,
} from './mentorship-fixtures';

const CHECKLIST_LABELS = ['Conflict check', 'Suitability', 'Disclosure', 'Consent'];

beforeEach(() => {
  h.get.mockReset();
  h.post.mockReset();
  h.online.value = true;
  h.get.mockResolvedValue({ data: { data: [proposalRow()], nextCursor: null } });
});

describe('US-45.4 mentorship review and relationship safeguards', () => {
  it('US-45.4 listing proposals creates no relationship: the queue only reads', async () => {
    renderQueue();
    await screen.findByText('Programme: matches');
    expect(h.post).not.toHaveBeenCalled();
    expect(screen.getByText(/no relationship exists until a reviewer approves it/)).toBeInTheDocument();
  });

  it('US-45.4 the conflict, suitability, disclosure and consent checklist is always visible in review', async () => {
    const user = userEvent.setup();
    renderQueue();
    for (let round = 0; round < 2; round += 1) {
      await user.click(await screen.findByRole('button', { name: /Review proposal/ }));
      const dialog = await screen.findByRole('dialog');
      const checklist = within(dialog).getByTestId('mentorship-review-checklist');
      for (const label of CHECKLIST_LABELS) {
        expect(within(checklist).getByRole('radiogroup', { name: label })).toBeVisible();
      }
      await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    }
  });

  it('US-45.4 a conflicted proposal is blocked in review (client and server)', async () => {
    const user = userEvent.setup();
    h.post.mockRejectedValue(httpError(422, 'MENTORSHIP.SAFEGUARDING_BLOCK'));
    renderQueue();
    await user.click(await screen.findByRole('button', { name: /Review proposal/ }));
    await fillReview(user, {
      checks: ['Conflict flagged', 'Suitable', 'Disclosure complete', 'Consent confirmed'],
    });
    // Client: approval is not selectable while a conflict is flagged.
    expect(screen.getByRole('radio', { name: 'Approve' })).toBeDisabled();
    // Server: the backend re-enforces the block; its code is shown as text.
    await user.click(screen.getByRole('radio', { name: 'Reject' }));
    await user.click(screen.getByRole('button', { name: 'Record decision' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/A flagged conflict blocks the match/);
  });

  it('US-45.4 an approved relationship is bounded by a window end date', async () => {
    const user = userEvent.setup();
    h.post.mockResolvedValue({
      data: { review: { id: 'r1', decision: 'APPROVED' }, relationship: relationshipRow() },
    });
    renderQueue();
    await user.click(await screen.findByRole('button', { name: /Review proposal/ }));
    await fillReview(user, { decision: 'Approve', windowEnd: '2099-06-30' });
    await user.click(screen.getByRole('button', { name: 'Record decision' }));
    await waitFor(() => expect(h.post).toHaveBeenCalledTimes(1));
    expect(h.post.mock.calls[0][1].window_end).toMatch(/^2099-0[67]-/);
    expect(await screen.findByText(/A bounded relationship was created, ending/)).toBeInTheDocument();
  });

  it('US-45.4 report a concern is always visible: online with a known relationship', () => {
    renderDetail(REL_ID, { relationship: relationshipRow() });
    expect(screen.getByTestId('mentorship-report-concern')).toBeVisible();
  });

  it('US-45.4 report a concern is always visible: offline, and it explains what to do', async () => {
    const user = userEvent.setup();
    h.online.value = false;
    renderDetail(REL_ID);
    await user.click(screen.getByTestId('mentorship-report-concern'));
    expect(await screen.findByTestId('mentorship-concern-unavailable')).toHaveTextContent(
      /designated safeguarding lead/,
    );
    expect(h.post).not.toHaveBeenCalled();
  });

  it('US-45.4 report a concern is always visible: release disabled', async () => {
    const user = userEvent.setup();
    h.post.mockRejectedValue(httpError(404, 'RELEASE.OPERATION.DISABLED'));
    renderDetail(REL_ID, { relationship: relationshipRow() });
    await user.click(screen.getByRole('radio', { name: 'Going well' }));
    await user.click(screen.getByRole('button', { name: 'Record check-in' }));
    await screen.findByTestId('mentorship-release-disabled');
    expect(screen.getByTestId('mentorship-report-concern')).toBeVisible();
    expect(screen.getByTestId('mentorship-report-concern')).toBeEnabled();
  });

  it('US-45.4 report a concern is always visible: unknown relationship id', () => {
    renderDetail('not-a-uuid');
    expect(screen.getByTestId('mentorship-report-concern')).toBeVisible();
    expect(screen.getByRole('alert')).toHaveTextContent(/not found/);
  });
});
