// FR-005 (BP-BLUEPRINT-0717-001): explainable proposal + current human review
// of conflict, suitability, disclosure and consent before a bounded
// relationship exists. Staff "Mentorship review queue" screen.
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
  PROPOSAL_ID,
  fillReview,
  httpError,
  networkError,
  proposalRow,
  relationshipRow,
  renderQueue,
} from './mentorship-fixtures';

function queuePage(rows = [proposalRow()], nextCursor: string | null = null) {
  return { data: { data: rows, nextCursor } };
}

async function openReview(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: /Review proposal/ }));
  return screen.findByRole('dialog');
}

beforeEach(() => {
  h.get.mockReset();
  h.post.mockReset();
  h.online.value = true;
  h.get.mockResolvedValue(queuePage());
});

describe('MentorshipReviewQueue', () => {
  it('FR-005 lists proposals with explainable factors only, no score or ranking, and an age badge', async () => {
    renderQueue();
    expect(await screen.findByText('Programme: matches')).toBeInTheDocument();
    expect(screen.getByText('Industry: does not match')).toBeInTheDocument();
    expect(screen.getByText('Availability: stated by the mentor')).toBeInTheDocument();
    expect(screen.queryByText(/0\.93|93%/)).toBeNull();
    expect(screen.getByText('Waiting 3 days')).toBeInTheDocument();
    expect(h.get).toHaveBeenCalledWith('/mentorship/proposals', { params: { limit: 25 } });
    const limit = (h.get.mock.calls[0][1] as { params: { limit: number } }).params.limit;
    expect(limit).toBeLessThanOrEqual(100);
  });

  it('FR-005 the checklist must be fully answered before a decision can be recorded', async () => {
    const user = userEvent.setup();
    renderQueue();
    const dialog = await openReview(user);
    const record = within(dialog).getByRole('button', { name: 'Record decision' });
    expect(record).toBeDisabled();
    expect(within(dialog).getByTestId('mentorship-review-missing')).toHaveTextContent(
      'Conflict check, Suitability, Disclosure, Consent, Decision, Reason',
    );
    await fillReview(user, { decision: 'Reject' });
    expect(record).toBeEnabled();
  });

  it('FR-005 approve is unavailable while any check fails (flagged conflict)', async () => {
    const user = userEvent.setup();
    renderQueue();
    await openReview(user);
    await user.click(screen.getByRole('radio', { name: 'Conflict flagged' }));
    await user.click(screen.getByRole('radio', { name: 'Suitable' }));
    await user.click(screen.getByRole('radio', { name: 'Disclosure complete' }));
    await user.click(screen.getByRole('radio', { name: 'Consent confirmed' }));
    expect(screen.getByRole('radio', { name: 'Approve' })).toBeDisabled();
    expect(screen.getByText(/A flagged conflict blocks approval/)).toBeInTheDocument();
  });

  it('FR-005 sends Idempotency-Key equal to body intent_id with the CAS version and reason', async () => {
    const user = userEvent.setup();
    h.post.mockResolvedValue({ data: { review: { id: 'r1', decision: 'REJECTED' }, relationship: null } });
    renderQueue();
    await openReview(user);
    await fillReview(user, { decision: 'Reject', reason: 'Not a fit' });
    await user.click(screen.getByRole('button', { name: 'Record decision' }));
    await waitFor(() => expect(h.post).toHaveBeenCalledTimes(1));
    const [url, body, config] = h.post.mock.calls[0];
    expect(url).toBe(`/mentorship/proposals/${PROPOSAL_ID}/review`);
    expect(body).toMatchObject({
      expected_version: 3,
      conflict: 'CLEAR',
      suitability: 'SUITABLE',
      disclosure: 'COMPLETE',
      consent: 'CONFIRMED',
      decision: 'REJECTED',
      reason: 'Not a fit',
    });
    expect(typeof body.window_end).toBe('string');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText(/No relationship was created/)).toBeInTheDocument();
  });

  it('FR-005 a stale version (409) reloads the queue and tells the reviewer', async () => {
    const user = userEvent.setup();
    h.post.mockRejectedValue(httpError(409, 'MENTORSHIP.VERSION_CONFLICT'));
    renderQueue();
    await openReview(user);
    await fillReview(user, { decision: 'Reject' });
    await user.click(screen.getByRole('button', { name: 'Record decision' }));
    expect(await screen.findByTestId('mentorship-stale')).toHaveTextContent(/reloaded the latest version/);
    await waitFor(() => expect(h.get).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('FR-005 a safeguarding block (422) is shown as text by code', async () => {
    const user = userEvent.setup();
    h.post.mockRejectedValue(httpError(422, 'MENTORSHIP.SAFEGUARDING_BLOCK'));
    renderQueue();
    await openReview(user);
    await fillReview(user, { decision: 'Approve' });
    await user.click(screen.getByRole('button', { name: 'Record decision' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/cannot be approved/);
    expect(alert).toHaveAttribute('data-error-kind', 'safeguarding-block');
  });

  it("FR-005 the mentor's own proposal is denied by the server and the denial is shown clearly", async () => {
    const user = userEvent.setup();
    h.post.mockRejectedValue(httpError(403, 'MENTORSHIP.SELF_REVIEW'));
    renderQueue();
    await openReview(user);
    await fillReview(user, { decision: 'Reject' });
    await user.click(screen.getByRole('button', { name: 'Record decision' }));
    expect(await screen.findByText(/You are a participant in this proposal/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Record decision' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
  });

  it('FR-005 a lost response offers a status check that replays the same intent id', async () => {
    const user = userEvent.setup();
    h.post
      .mockRejectedValueOnce(networkError())
      .mockResolvedValueOnce({ data: { review: { id: 'r1', decision: 'REJECTED' }, relationship: null } });
    renderQueue();
    await openReview(user);
    await fillReview(user, { decision: 'Reject' });
    await user.click(screen.getByRole('button', { name: 'Record decision' }));
    expect(await screen.findByTestId('mentorship-review-checking')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Record decision' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Check status' }));
    await waitFor(() => expect(h.post).toHaveBeenCalledTimes(2));
    expect(h.post.mock.calls[1][1].intent_id).toBe(h.post.mock.calls[0][1].intent_id);
    expect(h.post.mock.calls[1][2].headers['Idempotency-Key']).toBe(h.post.mock.calls[0][1].intent_id);
  });

  it('FR-005 an approval links to the bounded relationship without participant identifiers', async () => {
    const user = userEvent.setup();
    h.post.mockResolvedValue({
      data: { review: { id: 'r1', decision: 'APPROVED' }, relationship: relationshipRow() },
    });
    renderQueue();
    await openReview(user);
    await fillReview(user, { decision: 'Approve' });
    await user.click(screen.getByRole('button', { name: 'Record decision' }));
    expect(await screen.findByRole('link', { name: 'Open the relationship' })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/aaaaaaaa|bbbbbbbb|mentor@example\.test/);
  });

  it('FR-005 release-disabled renders not available in this release', async () => {
    h.get.mockRejectedValue(httpError(404, 'RELEASE.OPERATION.DISABLED'));
    renderQueue();
    expect(await screen.findByTestId('mentorship-release-disabled')).toHaveTextContent(
      'not available in this release',
    );
  });

  it('FR-005 the current release guard code (503 RELEASE_AUTHORITY_UNAVAILABLE) is also not-available', async () => {
    h.get.mockRejectedValue(httpError(503, 'RELEASE_AUTHORITY_UNAVAILABLE'));
    renderQueue();
    expect(await screen.findByTestId('mentorship-release-disabled')).toBeInTheDocument();
  });

  it('FR-005 offline renders the connected-only message and makes no request', () => {
    h.online.value = false;
    renderQueue();
    expect(screen.getByTestId('mentorship-offline')).toHaveTextContent(/needs a connection/);
    expect(h.get).not.toHaveBeenCalled();
  });

  it('FR-005 focus returns to the Review button after the dialog is cancelled', async () => {
    const user = userEvent.setup();
    renderQueue();
    const review = await screen.findByRole('button', { name: /Review proposal/ });
    await user.click(review);
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.getByRole('button', { name: /Review proposal/ })).toHaveFocus());
  });

  it('FR-005 next page uses the keyset cursor', async () => {
    const user = userEvent.setup();
    h.get.mockResolvedValueOnce(queuePage([proposalRow()], PROPOSAL_ID));
    renderQueue();
    await user.click(await screen.findByRole('button', { name: 'Next page' }));
    await waitFor(() =>
      expect(h.get).toHaveBeenLastCalledWith('/mentorship/proposals', {
        params: { limit: 25, after: PROPOSAL_ID },
      }),
    );
  });

  it('FR-005 an empty queue says so', async () => {
    h.get.mockResolvedValue(queuePage([]));
    renderQueue();
    expect(await screen.findByTestId('mentorship-queue-empty')).toBeInTheDocument();
  });
});
