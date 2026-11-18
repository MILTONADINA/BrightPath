import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import {
  REPLY,
  REPLY_BODY,
  cardOf,
  contribution,
  fillReason,
  intentOf,
  openDialog,
  postCall,
  refusal,
  renderThread,
  rootTopic,
  serverThread,
  submitDialog,
  threadPage,
} from './discussionTestKit';

// FR-010 (BP-BLUEPRINT-0661-QUARANTINE-001): quarantine is a versioned server
// transition; the page never hides the item itself, it re-reads and renders
// the server's state.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

const GRANT = { viewer_capabilities: ['lms.discussion.quarantine'] };

describe('FR-010 quarantine', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('keeps the item on screen until the server reports it quarantined', async () => {
    const server = serverThread(get);
    server.set(threadPage([rootTopic(), contribution()], GRANT));
    renderThread();
    await screen.findByText(REPLY_BODY);
    let release: () => void = () => undefined;
    post.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () => {
            server.set(threadPage([rootTopic(), contribution({ state: 'quarantined', body: null, version: 4 })], GRANT));
            resolve({ data: { transition_id: 'q1' } });
          };
        }),
    );
    const dialog = openDialog(/^quarantine$/i, cardOf(REPLY_BODY));
    fillReason(dialog, 'Personal data');
    submitDialog(dialog, /^quarantine$/i);
    await waitFor(() => expect(post).toHaveBeenCalled());
    // While the request is in flight the browser has hidden nothing.
    expect(screen.getAllByText(REPLY_BODY, { exact: false }).length).toBeGreaterThan(0);
    release();
    expect((await screen.findAllByText(/Quarantine recorded\./)).length).toBeGreaterThan(0);
    expect(postCall(post, 0)[0]).toBe(`/lms/contributions/${REPLY}/quarantine`);
    expect(postCall(post, 0)[1]).toMatchObject({ base_version: 3, reason: 'Personal data' });
    intentOf(postCall(post, 0));
    const note = await screen.findByText(/a moderator quarantined this contribution/i);
    const card = note.closest('article');
    expect(card).not.toBeNull();
    expect(within(card as HTMLElement).queryByRole('button', { name: /^quarantine$/i })).not.toBeInTheDocument();
  });

  it('shows the separation-of-duties and stale refusals by code', async () => {
    serverThread(get).set(threadPage([rootTopic(), contribution()], GRANT));
    renderThread();
    await screen.findByText(REPLY_BODY);
    post
      .mockRejectedValueOnce(refusal('LMS.MODERATION.INVALID_TARGET', 422))
      .mockRejectedValueOnce(refusal('LMS.MODERATION.STALE_VERSION', 409));
    const dialog = openDialog(/^quarantine$/i, cardOf(REPLY_BODY));
    fillReason(dialog, 'First');
    submitDialog(dialog, /^quarantine$/i);
    expect(await within(dialog).findByText(/does not apply to this item/i)).toBeInTheDocument();
    fillReason(dialog, 'Second');
    submitDialog(dialog, /^quarantine$/i);
    expect(await within(dialog).findByText(/changed after you opened it/i)).toBeInTheDocument();
  });
});
