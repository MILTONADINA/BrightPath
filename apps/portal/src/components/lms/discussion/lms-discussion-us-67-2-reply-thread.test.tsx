import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import {
  REPLY_BODY,
  cardOf,
  contribution,
  intentOf,
  postCall,
  refusal,
  renderThread,
  rootTopic,
  serverThread,
  threadPage,
} from './discussionTestKit';

// US-67.2: reply within an authorized thread. The composer creates one
// attributable reply per intent, renders a locked thread from the server's
// state, and shows cross-topic, blocked and revoked refusals by code.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

// The reply composer renders only with the exact server-granted capability.
const REPLY_GRANT = { viewer_capabilities: ['lms.discussion.reply'] };

const field = () => screen.getByRole('textbox', { name: /your reply/i });
const postButton = () => screen.getByRole('button', { name: /post reply/i });

describe('US-67.2 reply within an authorized thread', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('renders a locked thread from the server state with replying disabled and history readable', async () => {
    serverThread(get).set(threadPage([rootTopic(), contribution()], { ...REPLY_GRANT, thread: { locked: true, version: 3 } }));
    renderThread();
    await screen.findByText(REPLY_BODY);
    expect(screen.getByText('This thread is locked')).toBeInTheDocument();
    expect(field()).toBeDisabled();
    expect(postButton()).toBeDisabled();
    expect(within(cardOf(REPLY_BODY)).queryByRole('button', { name: /reply to this/i })).not.toBeInTheDocument();
  });

  it.each([
    ['LMS.DISCUSSION.PARENT_INVALID', 422, /cannot reply to that contribution/i],
    ['LMS.DISCUSSION.PARTICIPANT_BLOCKED', 403, /cannot post in this thread/i],
    ['LMS.DISCUSSION.AUDIENCE_DENIED', 403, /not available to you/i],
    ['LMS.DISCUSSION.CONTENT_REJECTED', 400, /use plain text only/i],
  ])('shows the %s refusal and keeps the draft text', async (code, status, message) => {
    serverThread(get).set(threadPage([rootTopic()], REPLY_GRANT));
    renderThread();
    await screen.findByText(/why do leaves/i);
    post.mockRejectedValueOnce(refusal(code, status));
    fireEvent.change(field(), { target: { value: 'My reply' } });
    fireEvent.click(postButton());
    expect((await screen.findAllByText(message)).length).toBeGreaterThan(0);
    expect(field()).toHaveValue('My reply');
  });

  it('sends one intent id as both the Idempotency-Key header and the body intent_id', async () => {
    serverThread(get).set(threadPage([rootTopic()], REPLY_GRANT));
    renderThread();
    await screen.findByText(/why do leaves/i);
    post.mockResolvedValueOnce({ data: { transition_id: 'x' } });
    fireEvent.change(field(), { target: { value: 'One reply' } });
    fireEvent.click(postButton());
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(intentOf(postCall(post, 0))).toMatch(/^[0-9a-f-]{36}$/);
  });
});
