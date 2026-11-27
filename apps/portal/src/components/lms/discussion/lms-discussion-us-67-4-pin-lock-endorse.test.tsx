import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import { REPLY_BODY, cardOf, contribution, renderThread, rootTopic, serverThread, threadPage } from './discussionTestKit';

// US-67.4: pin, lock and endorse under current authority. Each is a separate
// capability; a role title or another curation grant confers none of them.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

const OPEN = { locked: false, version: 2 };

describe('US-67.4 pin, lock and endorse under current authority', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('a lock grant offers lock only', async () => {
    serverThread(get).set(threadPage([rootTopic(), contribution()], { viewer_capabilities: ['lms.discussion.lock'], thread: OPEN }));
    renderThread();
    await screen.findByText(REPLY_BODY);
    expect(screen.getByRole('button', { name: /lock thread/i })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /^pin$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /endorse answer/i })).not.toBeInTheDocument();
  });

  it('a pin grant offers pin only', async () => {
    serverThread(get).set(threadPage([rootTopic(), contribution()], { viewer_capabilities: ['lms.discussion.pin'], thread: OPEN }));
    renderThread();
    await screen.findByText(REPLY_BODY);
    expect(within(cardOf(REPLY_BODY)).getByRole('button', { name: /^pin$/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /lock thread/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /endorse answer/i })).not.toBeInTheDocument();
  });

  it('an endorse grant offers endorse only', async () => {
    serverThread(get).set(threadPage([rootTopic(), contribution()], { viewer_capabilities: ['lms.discussion.endorse'], thread: OPEN }));
    renderThread();
    await screen.findByText(REPLY_BODY);
    expect(within(cardOf(REPLY_BODY)).getByRole('button', { name: /endorse answer/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /lock thread/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^pin$/i })).not.toBeInTheDocument();
  });

  it('a role-like label in the grant list confers nothing', async () => {
    serverThread(get).set(threadPage([rootTopic(), contribution()], { viewer_capabilities: ['teacher', 'moderator'], thread: OPEN }));
    renderThread();
    await screen.findByText(REPLY_BODY);
    for (const name of [/lock thread/i, /^pin$/i, /endorse answer/i, /reopen thread/i]) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    }
  });
});
