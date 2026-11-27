import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import {
  TOPIC,
  fillReason,
  intentOf,
  liveRegion,
  openDialog,
  postCall,
  renderThread,
  rootTopic,
  serverThread,
  submitDialog,
  threadPage,
} from './discussionTestKit';

// FR-008 (BP-BLUEPRINT-0661-LOCK-001): lock and reopen are separate
// capabilities, need the server's thread version, and a locked thread keeps
// its history readable while replying is disabled.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

describe('FR-008 lock and reopen', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('keeps lock disabled with an explanation when the server returns no thread state', async () => {
    serverThread(get).set(threadPage([rootTopic()], { viewer_capabilities: ['lms.discussion.lock'] }));
    renderThread();
    await screen.findByText(/why do leaves/i);
    expect(screen.getByRole('button', { name: /lock thread/i })).toBeDisabled();
    expect(screen.getByText(/did not return the thread’s lock state/i)).toBeInTheDocument();
  });

  it('locks an open thread against the thread version', async () => {
    const server = serverThread(get);
    const caps = ['lms.discussion.lock', 'lms.discussion.reply'];
    server.set(threadPage([rootTopic()], { viewer_capabilities: caps, thread: { locked: false, version: 5 } }));
    renderThread();
    await screen.findByText(/why do leaves/i);
    post.mockImplementationOnce(() => {
      server.set(threadPage([rootTopic()], { viewer_capabilities: caps, thread: { locked: true, version: 6 } }));
      return Promise.resolve({ data: { transition_id: 'l1' } });
    });
    const dialog = openDialog(/lock thread/i);
    fillReason(dialog, 'Discussion closed for the exam');
    submitDialog(dialog, /lock thread/i);
    await waitFor(() => expect(liveRegion()).toHaveTextContent('Thread locked.'));
    expect(postCall(post, 0)[0]).toBe(`/lms/topics/${TOPIC}/lock`);
    expect(postCall(post, 0)[1]).toMatchObject({ base_version: 5 });
    intentOf(postCall(post, 0));
    expect(await screen.findByText('This thread is locked')).toBeInTheDocument();
    expect(screen.getByText(/why do leaves/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /post reply/i })).toBeDisabled();
    // Reopening needs the separate reopen capability, which is not granted.
    expect(screen.queryByRole('button', { name: /reopen thread/i })).not.toBeInTheDocument();
  });

  it('reopens a locked thread only with the reopen capability', async () => {
    serverThread(get).set(
      threadPage([rootTopic()], { viewer_capabilities: ['lms.discussion.reopen'], thread: { locked: true, version: 6 } }),
    );
    renderThread();
    await screen.findByText(/why do leaves/i);
    post.mockResolvedValueOnce({ data: { transition_id: 'u1' } });
    const dialog = openDialog(/reopen thread/i);
    fillReason(dialog, 'Exam over');
    submitDialog(dialog, /reopen thread/i);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(postCall(post, 0)[0]).toBe(`/lms/topics/${TOPIC}/reopen`);
    expect(postCall(post, 0)[1]).toMatchObject({ base_version: 6 });
  });
});
