import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import {
  DECISION,
  contribution,
  dialogClosed,
  fillReason,
  intentOf,
  liveRegion,
  openDialog,
  postCall,
  refusal,
  renderThread,
  rootTopic,
  serverThread,
  submitDialog,
  threadPage,
} from './discussionTestKit';

// FR-003 (BP-BLUEPRINT-0661-APPEAL-001): the affected participant sees a safe
// summary and may appeal with its own capability; focus returns to the trigger.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

const decided = (over = {}) =>
  contribution({
    state: 'quarantined',
    body: null,
    version: 6,
    moderation: { transition_id: DECISION, operation: 'quarantine', state: 'in_effect', appealable: true, recorded_at: '2026-11-03T12:00:00.000Z' },
    ...over,
  });

describe('FR-003 appeal', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('appeals the decision with the contribution version as base', async () => {
    serverThread(get).set(threadPage([rootTopic(), decided()], { viewer_capabilities: ['lms.discussion.appeal'] }));
    renderThread();
    post.mockResolvedValueOnce({ data: { transition_id: 'a1' } });
    await screen.findByText(/the reason and any evidence are not shown here/i);
    const dialog = openDialog(/appeal this decision/i);
    fillReason(dialog, 'I was answering the question');
    submitDialog(dialog, /send appeal/i);
    await waitFor(() => expect(liveRegion()).toHaveTextContent('Appeal recorded.'));
    expect(postCall(post, 0)[0]).toBe(`/lms/moderation/${DECISION}/appeal`);
    expect(postCall(post, 0)[1]).toMatchObject({ base_version: 6 });
    intentOf(postCall(post, 0));
  });

  it('shows the closed appeal window by code', async () => {
    serverThread(get).set(threadPage([rootTopic(), decided()], { viewer_capabilities: ['lms.discussion.appeal'] }));
    renderThread();
    post.mockRejectedValueOnce(refusal('LMS.DISCUSSION.APPEAL_WINDOW_CLOSED', 409));
    await screen.findByText(/the reason and any evidence are not shown here/i);
    const dialog = openDialog(/appeal this decision/i);
    fillReason(dialog, 'Late');
    submitDialog(dialog, /send appeal/i);
    expect(await within(dialog).findByText(/appeal window for this decision has closed/i)).toBeInTheDocument();
  });

  it('keeps a block appeal disabled while the participant version is absent', async () => {
    serverThread(get).set(
      threadPage([rootTopic(), decided({ state: 'visible', body: 'text', moderation: { transition_id: DECISION, operation: 'block', state: 'in_effect', appealable: true, recorded_at: '2026-11-03T12:00:00.000Z' } })], {
        viewer_capabilities: ['lms.discussion.appeal'],
      }),
    );
    renderThread();
    expect(await screen.findByText(/blocked your participation in this thread/i)).toBeInTheDocument();
    expect(screen.getByText(/appeal is not available yet/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /appeal this decision/i })).not.toBeInTheDocument();
  });

  it('returns focus to the appeal button when the dialog closes', async () => {
    serverThread(get).set(threadPage([rootTopic(), decided()], { viewer_capabilities: ['lms.discussion.appeal'] }));
    renderThread();
    const trigger = await screen.findByRole('button', { name: /appeal this decision/i });
    trigger.focus();
    const dialog = openDialog(/appeal this decision/i);
    fireEvent.click(within(dialog).getByRole('button', { name: /cancel/i }));
    await dialogClosed();
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    expect(post).not.toHaveBeenCalled();
  });
});
