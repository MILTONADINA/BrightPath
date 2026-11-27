import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import {
  REPLY,
  REPLY_BODY,
  cardOf,
  contribution,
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

// FR-009 (BP-BLUEPRINT-0661-PIN-001): a pin binds one contribution version and
// never discloses withheld bytes; the page shows only the server's pin state.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

const GRANT = { viewer_capabilities: ['lms.discussion.pin'] };

describe('FR-009 pin', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('pins the exact version shown', async () => {
    const server = serverThread(get);
    server.set(threadPage([rootTopic(), contribution({ version: 2 })], GRANT));
    renderThread();
    await screen.findByText(REPLY_BODY);
    post.mockImplementationOnce(() => {
      server.set(threadPage([rootTopic(), contribution({ version: 3, pinned: true })], GRANT));
      return Promise.resolve({ data: { transition_id: 'p1' } });
    });
    const dialog = openDialog(/^pin$/i, cardOf(REPLY_BODY));
    expect(within(dialog).getByText(/pinning grants no new access/i)).toBeInTheDocument();
    fillReason(dialog, 'Good example');
    submitDialog(dialog, /^pin$/i);
    await waitFor(() => expect(liveRegion()).toHaveTextContent('Pin recorded.'));
    expect(postCall(post, 0)[0]).toBe(`/lms/contributions/${REPLY}/pin`);
    expect(postCall(post, 0)[1]).toMatchObject({ base_version: 2 });
    intentOf(postCall(post, 0));
    expect(await within(cardOf(REPLY_BODY)).findByText('Pinned')).toBeInTheDocument();
    expect(within(cardOf(REPLY_BODY)).queryByRole('button', { name: /^pin$/i })).not.toBeInTheDocument();
  });

  it('shows neither bytes nor a pin badge once the server withholds the contribution', async () => {
    serverThread(get).set(threadPage([rootTopic(), contribution({ state: 'withheld', body: null, pinned: false })], GRANT));
    renderThread();
    expect(await screen.findByText(/withheld because a contribution above it was quarantined/i)).toBeInTheDocument();
    expect(screen.queryByText(REPLY_BODY)).not.toBeInTheDocument();
    expect(screen.queryByText('Pinned')).not.toBeInTheDocument();
  });
});
