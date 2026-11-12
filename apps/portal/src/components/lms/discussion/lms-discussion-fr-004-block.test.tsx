import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import {
  AUTHOR,
  REPLY_BODY,
  TOPIC,
  cardOf,
  contribution,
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

// FR-004 (BP-BLUEPRINT-0661-BLOCK-001): block is its own capability and needs
// the participant interaction version; without it the control stays disabled.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

describe('FR-004 block', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('keeps block disabled and explains why when the participant version is absent', async () => {
    serverThread(get).set(threadPage([rootTopic(), contribution()], { viewer_capabilities: ['lms.discussion.block'] }));
    renderThread();
    await screen.findByText(REPLY_BODY);
    const button = within(cardOf(REPLY_BODY)).getByRole('button', { name: /block author/i });
    expect(button).toBeDisabled();
    expect(within(cardOf(REPLY_BODY)).getByText(/did not return the version they need/i)).toBeInTheDocument();
  });

  it('blocks the author in this thread only, with the participant version as base', async () => {
    serverThread(get).set(
      threadPage([rootTopic(), contribution({ participant_version: 2 })], { viewer_capabilities: ['lms.discussion.block'] }),
    );
    renderThread();
    await screen.findByText(REPLY_BODY);
    post.mockResolvedValueOnce({ data: { transition_id: 'b1' } });
    const dialog = openDialog(/block author/i, cardOf(REPLY_BODY));
    expect(within(dialog).getByText(/only to this participant’s interaction in this thread/i)).toBeInTheDocument();
    fillReason(dialog, 'Repeated harassment');
    submitDialog(dialog, /block author/i);
    await waitFor(() => expect(liveRegion()).toHaveTextContent('Block recorded for this thread.'));
    const call = postCall(post, 0);
    expect(call[0]).toBe(`/lms/participants/${AUTHOR}/block`);
    expect(call[1]).toMatchObject({ topic_id: TOPIC, base_version: 2, reason: 'Repeated harassment' });
    intentOf(call);
  });

  it('shows a stale block refusal by code', async () => {
    serverThread(get).set(
      threadPage([rootTopic(), contribution({ participant_version: 2 })], { viewer_capabilities: ['lms.discussion.block'] }),
    );
    renderThread();
    await screen.findByText(REPLY_BODY);
    post.mockRejectedValueOnce(refusal('LMS.MODERATION.STALE_VERSION', 409));
    const dialog = openDialog(/block author/i, cardOf(REPLY_BODY));
    fillReason(dialog, 'Old view');
    submitDialog(dialog, /block author/i);
    expect(await within(dialog).findByText(/changed after you opened it/i)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /cancel/i }));
  });
});
