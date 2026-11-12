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

// FR-006 (BP-BLUEPRINT-0661-ENDORSE-001): endorsement binds one exact answer
// version under its own capability; the page shows only the server's
// endorsement projection.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

const GRANT = { viewer_capabilities: ['lms.discussion.endorse'] };

describe('FR-006 endorse', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('endorses the exact version shown and then renders the server projection', async () => {
    const server = serverThread(get);
    server.set(threadPage([rootTopic(), contribution({ version: 5 })], GRANT));
    renderThread();
    await screen.findByText(REPLY_BODY);
    post.mockImplementationOnce(() => {
      server.set(threadPage([rootTopic(), contribution({ version: 6, endorsed_version: 5 })], GRANT));
      return Promise.resolve({ data: { transition_id: 'e1' } });
    });
    const dialog = openDialog(/endorse answer/i, cardOf(REPLY_BODY));
    fillReason(dialog, 'Accurate');
    submitDialog(dialog, /endorse answer/i);
    await waitFor(() => expect(liveRegion()).toHaveTextContent('Endorsement recorded'));
    expect(postCall(post, 0)[0]).toBe(`/lms/answers/${REPLY}/endorse`);
    expect(postCall(post, 0)[1]).toMatchObject({ base_version: 5 });
    intentOf(postCall(post, 0));
    expect(await screen.findByText('Endorsed answer (version 5)')).toBeInTheDocument();
  });

  it('offers no endorse control for a version the server already shows as endorsed', async () => {
    serverThread(get).set(threadPage([rootTopic({ endorsed_version: 1 }), contribution({ version: 4, endorsed_version: 4 })], GRANT));
    renderThread();
    await screen.findByText(REPLY_BODY);
    expect(within(cardOf(REPLY_BODY)).queryByRole('button', { name: /endorse answer/i })).not.toBeInTheDocument();
  });

  it('offers no endorse control on a quarantined contribution', async () => {
    serverThread(get).set(threadPage([rootTopic({ state: 'quarantined', body: null })], GRANT));
    renderThread();
    await screen.findByText(/a moderator quarantined this contribution/i);
    expect(screen.queryByRole('button', { name: /endorse answer/i })).not.toBeInTheDocument();
  });
});
