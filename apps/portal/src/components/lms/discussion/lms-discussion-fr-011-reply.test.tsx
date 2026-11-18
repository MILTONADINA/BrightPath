import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import {
  REPLY,
  REPLY_BODY,
  TOPIC,
  contribution,
  intentOf,
  liveRegion,
  lostResponse,
  postCall,
  refusal,
  renderThread,
  rootTopic,
  serverThread,
  threadPage,
  cardOf,
} from './discussionTestKit';

// FR-011 (BP-BLUEPRINT-0661-REPLY-001): one bounded, attributable reply with an
// idempotent receipt; locked threads and offline state never post or queue.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

// The reply composer renders only with the exact server-granted capability.
const REPLY_GRANT = { viewer_capabilities: ['lms.discussion.reply'] };

const field = () => screen.getByRole('textbox', { name: /your reply/i });
const postButton = () => screen.getByRole('button', { name: /post reply/i });

describe('FR-011 reply composer', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });
  afterEach(() => vi.restoreAllMocks());

  it('posts one reply and reuses the intent id when the same reply is retried', async () => {
    serverThread(get).set(threadPage([rootTopic()], REPLY_GRANT));
    renderThread();
    await screen.findByText(/why do leaves/i);
    post.mockRejectedValueOnce(lostResponse()).mockResolvedValueOnce({ data: { transition_id: 'x' } });
    fireEvent.change(field(), { target: { value: '  Because of chlorophyll.  ' } });
    fireEvent.click(postButton());
    expect((await screen.findAllByText(/did not complete/i)).length).toBeGreaterThan(0);
    fireEvent.click(postButton());
    await waitFor(() => expect(liveRegion()).toHaveTextContent('Reply posted.'));
    const [a, b] = [postCall(post, 0), postCall(post, 1)];
    expect(a[0]).toBe(`/lms/topics/${TOPIC}/replies`);
    // OP-DEDUP-FU-PORTAL-DISCUSSION: feature 68 reply shape (rich-text body).
    expect(a[1]).toMatchObject({
      body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Because of chlorophyll.' }] }] },
    });
    expect(a[1]).not.toHaveProperty('parent_id');
    expect(a[1]).not.toHaveProperty('parent_reply_id');
    expect(intentOf(b)).toBe(intentOf(a));
    expect(field()).toHaveValue('');
  });

  it('sends the parent id when replying to a contribution', async () => {
    serverThread(get).set(threadPage([rootTopic(), contribution()], REPLY_GRANT));
    renderThread();
    await screen.findByText(REPLY_BODY);
    post.mockResolvedValueOnce({ data: { transition_id: 'x' } });
    fireEvent.click(within(cardOf(REPLY_BODY)).getByRole('button', { name: /reply to this/i }));
    fireEvent.change(field(), { target: { value: 'I agree.' } });
    fireEvent.click(postButton());
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(postCall(post, 0)[1]).toMatchObject({
      body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'I agree.' }] }] },
      parent_reply_id: REPLY,
    });
    expect(postCall(post, 0)[1]).not.toHaveProperty('parent_id');
  });

  it('shows a persistent lock notice and disables replying after a THREAD_LOCKED refusal', async () => {
    serverThread(get).set(threadPage([rootTopic()], REPLY_GRANT));
    renderThread();
    await screen.findByText(/why do leaves/i);
    post.mockRejectedValueOnce(refusal('LMS.DISCUSSION.THREAD_LOCKED', 422));
    fireEvent.change(field(), { target: { value: 'Late reply' } });
    fireEvent.click(postButton());
    expect(await screen.findByText('This thread is locked')).toBeInTheDocument();
    expect(field()).toBeDisabled();
    expect(postButton()).toBeDisabled();
  });

  it('says nothing is saved or queued while offline and never posts', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    serverThread(get).set(threadPage([rootTopic()], REPLY_GRANT));
    renderThread();
    await screen.findByText(/why do leaves/i);
    expect(screen.getByText(/nothing you write here is saved or queued/i)).toBeInTheDocument();
    fireEvent.change(field(), { target: { value: 'Offline reply' } });
    expect(postButton()).toBeDisabled();
    fireEvent.click(postButton());
    expect(post).not.toHaveBeenCalled();
  });
});
