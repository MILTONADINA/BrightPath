import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { CASE_ID, DECISION, REPLY_BODY, contribution, refusal, renderThread, rootTopic, serverThread, threadPage } from './discussionTestKit';

// FR-002 (BP-BLUEPRINT-0661-001): moderation is a server transition. The page
// renders the server's visibility state, offers no control the server did not
// grant, and answers "not found" and "not allowed" identically.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

const CONTROLS = [/^report$/i, /^quarantine$/i, /escalate/i, /^correct$/i, /^block/i, /^pin$/i, /endorse/i, /lock thread/i];

describe('FR-002 moderation visibility', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('shows no moderation or curation control when the server grants none', async () => {
    serverThread(get).set(threadPage([rootTopic(), contribution()]));
    renderThread();
    await screen.findByText(REPLY_BODY);
    for (const name of CONTROLS) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    }
  });

  it('ignores capability ids it does not know', async () => {
    serverThread(get).set(threadPage([rootTopic(), contribution()], { viewer_capabilities: ['teacher', 'lms.discussion.*', 'admin'] }));
    renderThread();
    await screen.findByText(REPLY_BODY);
    expect(screen.queryByRole('button', { name: /^report$/i })).not.toBeInTheDocument();
  });

  it('renders withheld and quarantined items from the server without their bytes', async () => {
    serverThread(get).set(
      threadPage([
        rootTopic({ state: 'quarantined', body: null }),
        contribution({ state: 'withheld', body: null }),
      ]),
    );
    renderThread();
    expect(await screen.findByText(/a moderator quarantined this contribution/i)).toBeInTheDocument();
    expect(screen.getByText(/withheld because a contribution above it was quarantined/i)).toBeInTheDocument();
    expect(screen.getByText('Withheld')).toBeInTheDocument();
    expect(screen.queryByText(REPLY_BODY)).not.toBeInTheDocument();
    expect(screen.queryByText(CASE_ID)).not.toBeInTheDocument();
  });

  it('answers a 403 and a 404 with the same denied state', async () => {
    get.mockRejectedValueOnce(refusal('FORBIDDEN', 403));
    const a = renderThread();
    const denied403 = (await screen.findByText(/not available to you/i)).textContent;
    a.unmount();
    get.mockRejectedValueOnce(refusal('LMS.DISCUSSION.NOT_FOUND', 404));
    renderThread();
    const denied404 = (await screen.findByText(/not available to you/i)).textContent;
    expect(denied404).toBe(denied403);
  });

  it('renders an unavailable state for a disabled operation, by code', async () => {
    get.mockRejectedValueOnce(refusal('RELEASE_AUTHORITY_UNAVAILABLE', 503));
    renderThread();
    expect(await screen.findByText(/not available in this release/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /try again/i })).not.toBeInTheDocument();
  });

  it('shows the empty state when the server returns no contributions', async () => {
    serverThread(get).set(threadPage([]));
    renderThread();
    expect(await screen.findByText('No topics yet.')).toBeInTheDocument();
  });

  it('offers a retry for an uncoded failure', async () => {
    get.mockRejectedValueOnce(new Error('boom'));
    renderThread();
    const retry = await screen.findByRole('button', { name: /try again/i });
    serverThread(get).set(threadPage([rootTopic()]));
    fireEvent.click(retry);
    await waitFor(() => expect(screen.getByText(/why do leaves/i)).toBeInTheDocument());
    expect(within(document.body).queryByText(/could not load/i)).not.toBeInTheDocument();
  });

  it('without a server grant list offers no reply, appeal, block, lock or endorse control (deny by default)', async () => {
    const decided = contribution({
      state: 'quarantined',
      body: null,
      participant_version: 2,
      moderation: { transition_id: DECISION, operation: 'quarantine', state: 'in_effect', appealable: true, recorded_at: '2026-11-03T12:00:00.000Z' },
    });
    serverThread(get).set(threadPage([rootTopic(), decided], { thread: { locked: false, version: 4 } }));
    renderThread();
    expect(await screen.findAllByText(/a moderator quarantined this contribution\./i)).not.toHaveLength(0);
    expect(screen.queryByRole('textbox', { name: /your reply/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /appeal this decision/i })).not.toBeInTheDocument();
    for (const name of CONTROLS) expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    expect(screen.getByText(/replying is not available to you here/i)).toBeInTheDocument();
  });

  it('offers appeal only when the server grants it AND marks the decision appealable', async () => {
    const decided = (appealable: boolean) =>
      contribution({ state: 'quarantined', body: null, moderation: { transition_id: DECISION, operation: 'quarantine', state: 'in_effect', appealable, recorded_at: '2026-11-03T12:00:00.000Z' } });
    const server = serverThread(get);
    server.set(threadPage([rootTopic(), decided(false)], { viewer_capabilities: ['lms.discussion.appeal'] }));
    const first = renderThread();
    await screen.findByText(/the reason and any evidence are not shown here/i);
    expect(screen.queryByRole('button', { name: /appeal this decision/i })).not.toBeInTheDocument();
    first.unmount();
    server.set(threadPage([rootTopic(), decided(true)], { viewer_capabilities: ['lms.discussion.appeal'] }));
    renderThread();
    expect(await screen.findByRole('button', { name: /appeal this decision/i })).toBeEnabled();
  });
});
