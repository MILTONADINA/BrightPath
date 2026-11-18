import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ForumDetail from './ForumDetail';
import {
  DECISION,
  FORUM,
  REPLY,
  REPLY_BODY,
  ROOT_BODY,
  TOPIC,
  cardOf,
  contribution,
  dialogClosed,
  fillReason,
  intentOf,
  lostResponse,
  openDialog,
  postCall,
  refusal,
  rootTopic,
  serverThread,
  submitDialog,
  threadPage,
  withQueryClient,
} from '@/components/lms/discussion/discussionTestKit';

// Feature 67 (BPB-LMS-DISCUSSION-UNLOCKING) D4 joined-journey anchors named in
// the spec's Test Coverage Map. The page reads the server's moderation
// projection, shows a control only for a capability the server grants, sends
// one intent id (header + body) per user intent and renders coded refusals.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));
// The forum's topic list (GET /lms/forums/:forumId/topics) is covered by
// components/lms/topics/fr-001-us-67-1-topic-list.test.tsx; here it is a fixed
// server answer so `get` serves only the thread read.
const TOPIC_ROW = { id: TOPIC, forum_id: FORUM, author_id: TOPIC, created_at: '2026-11-01T08:00:00.000Z', version: 1, excerpt: 'Leaves in the dry season', published: true, locked: false };

/** The discussion announcement, not the always-mounted LMS offline status. */
function liveRegion(): HTMLElement {
  const regions = screen.getAllByRole('status').filter((el) => el.getAttribute('data-testid') !== 'lms-offline-live-region');
  expect(regions).toHaveLength(1);
  return regions[0];
}
vi.mock('@/hooks/queries/useLmsTopics', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/queries/useLmsTopics')>()),
  useLmsForumTopics: () => ({ isLoading: false, isError: false, hasNextPage: false, data: { pages: [{ items: [TOPIC_ROW], next_cursor: null }] } }),
}));

function renderPage(topicId: string = TOPIC) {
  return withQueryClient(
    <MemoryRouter initialEntries={[`/lms/forums/${FORUM}?topic=${topicId}`]}>
      <Routes>
        <Route path="/lms/forums/:forumId" element={<ForumDetail />} />
      </Routes>
    </MemoryRouter>,
  );
}

const STALE = () => refusal('LMS.MODERATION.STALE_VERSION', 409);

describe('BPB-LMS-DISCUSSION-UNLOCKING D4 joined journey', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('BP-BLUEPRINT-0661-AC-001: Hide a reported reply in the browser while the direct API remains accessible', async () => {
    const server = serverThread(get);
    const second = contribution({ id: '31000000-0000-4000-8000-000000000031', body: 'A second, visible reply.' });
    server.set(
      threadPage([rootTopic(), contribution({ state: 'quarantined', body: null, version: 4 }), second], {
        viewer_capabilities: ['lms.discussion.report'],
      }),
    );
    renderPage();

    await screen.findByText(ROOT_BODY);
    // The server's read is the only source of what is shown.
    expect(get).toHaveBeenCalledWith(`/lms/topics/${TOPIC}/contributions`, expect.anything());
    // Every item the server returned is rendered; the browser drops nothing.
    expect(screen.getAllByRole('article')).toHaveLength(3);
    // The withheld item carries no bytes and is labelled in text, not colour.
    expect(screen.getByText(/a moderator quarantined this contribution/i)).toBeInTheDocument();
    expect(screen.getByText('Quarantined')).toBeInTheDocument();
    expect(screen.queryByText(REPLY_BODY)).not.toBeInTheDocument();

    // Reporting a visible reply does not hide it in the browser: after the
    // transition the page re-reads and renders whatever the server returns.
    post.mockResolvedValueOnce({ data: { transition_id: 't1', operation: 'report' } });
    const readsBefore = get.mock.calls.length;
    const dialog = openDialog(/^report$/i, cardOf('A second, visible reply.'));
    fillReason(dialog, 'Off-topic and unkind');
    submitDialog(dialog, /^report$/i);
    await waitFor(() => expect(liveRegion()).toHaveTextContent('Report recorded.'));
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(readsBefore));
    await dialogClosed();
    expect(screen.getByText('A second, visible reply.')).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(3);
  });

  it('BP-BLUEPRINT-0661-APPEAL-AC-001: An authorized appeal succeeds and a stale or unauthorized appeal is denied', async () => {
    const server = serverThread(get);
    const moderated = contribution({
      state: 'quarantined',
      body: null,
      version: 4,
      moderation: { transition_id: DECISION, operation: 'quarantine', state: 'in_effect', appealable: true, recorded_at: '2026-11-02T10:00:00.000Z' },
    });
    server.set(threadPage([rootTopic(), moderated], { viewer_capabilities: ['lms.discussion.appeal'] }));
    const first = renderPage();

    // Safe summary only: the kind of decision and when, never reason/evidence.
    expect(await screen.findByText(/a moderator quarantined this contribution on/i)).toBeInTheDocument();
    expect(screen.getByText(/the reason and any evidence are not shown here/i)).toBeInTheDocument();

    post.mockResolvedValueOnce({ data: { transition_id: 'a1', operation: 'appeal' } }).mockRejectedValueOnce(STALE());
    let dialog = openDialog(/appeal this decision/i);
    expect(within(dialog).getByText('What is stored')).toBeInTheDocument();
    fillReason(dialog, 'My reply answered the question');
    submitDialog(dialog, /send appeal/i);
    await waitFor(() => expect(liveRegion()).toHaveTextContent('Appeal recorded.'));
    const call = postCall(post, 0);
    expect(call[0]).toBe(`/lms/moderation/${DECISION}/appeal`);
    expect(call[1]).toMatchObject({ base_version: 4, reason: 'My reply answered the question' });
    expect(intentOf(call)).toEqual(expect.any(String));

    // Stale base version: refused by code, and nothing claims success.
    await dialogClosed();
    dialog = openDialog(/appeal this decision/i);
    fillReason(dialog, 'Second attempt');
    submitDialog(dialog, /send appeal/i);
    expect(await within(dialog).findByText(/changed after you opened it/i)).toBeInTheDocument();
    first.unmount();

    // Unauthorized: without the server's appeal grant there is no appeal control.
    server.set(threadPage([rootTopic(), moderated], { viewer_capabilities: [] }));
    renderPage();
    expect(await screen.findByText(/a moderator quarantined this contribution on/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /appeal this decision/i })).not.toBeInTheDocument();
  });

  it('BP-BLUEPRINT-0661-CORRECT-AC-001: An authorized correction succeeds and a stale or unauthorized correction is denied', async () => {
    const server = serverThread(get);
    server.set(threadPage([rootTopic(), contribution()], { viewer_capabilities: ['lms.discussion.correct'] }));
    const first = renderPage();
    await screen.findByText(REPLY_BODY);

    post
      .mockResolvedValueOnce({ data: { transition_id: 'c1', operation: 'correct' } })
      .mockRejectedValueOnce(refusal('LMS.DISCUSSION.NOT_AUTHOR', 403))
      .mockRejectedValueOnce(STALE());
    let dialog = openDialog(/^correct$/i, cardOf(REPLY_BODY));
    const text = within(dialog).getByRole('textbox', { name: /corrected text/i });
    expect(text).toHaveValue(REPLY_BODY);
    fireEvent.change(text, { target: { value: 'Chlorophyll breaks down, revealing carotenoids.' } });
    fillReason(dialog, 'Fix the explanation');
    submitDialog(dialog, /^correct$/i);
    await waitFor(() => expect(liveRegion()).toHaveTextContent('Correction recorded as a new version.'));
    const call = postCall(post, 0);
    expect(call[0]).toBe(`/lms/contributions/${REPLY}/correct`);
    expect(call[1]).toMatchObject({ base_version: 3, body: 'Chlorophyll breaks down, revealing carotenoids.' });
    intentOf(call);

    // A caller who is not the author is refused by the server's code.
    await dialogClosed();
    dialog = openDialog(/^correct$/i, cardOf(REPLY_BODY));
    fillReason(dialog, 'Not mine');
    submitDialog(dialog, /^correct$/i);
    expect(await within(dialog).findByText(/only the author/i)).toBeInTheDocument();

    // A stale base version is refused with no state change claimed.
    fillReason(dialog, 'Retry on an old version');
    submitDialog(dialog, /^correct$/i);
    expect(await within(dialog).findByText(/changed after you opened it/i)).toBeInTheDocument();
    first.unmount();

    // Unauthorized: no correct grant, no correct control.
    server.set(threadPage([rootTopic(), contribution()]));
    renderPage();
    await screen.findByText(REPLY_BODY);
    expect(screen.queryByRole('button', { name: /^correct$/i })).not.toBeInTheDocument();
  });

  it('BP-BLUEPRINT-0661-ENDORSE-AC-001: Endorse the correct answer version under current teaching authority', async () => {
    const server = serverThread(get);
    const grants = { viewer_capabilities: ['lms.discussion.endorse'] };
    server.set(threadPage([rootTopic(), contribution({ version: 2 })], grants));
    const first = renderPage();
    await screen.findByText(REPLY_BODY);

    post.mockImplementationOnce(() => {
      server.set(threadPage([rootTopic(), contribution({ version: 3, endorsed_version: 2 })], grants));
      return Promise.resolve({ data: { transition_id: 'e1', operation: 'endorse' } });
    });
    const dialog = openDialog(/endorse answer/i, cardOf(REPLY_BODY));
    expect(within(dialog).getByText(/the exact answer version you endorsed/i)).toBeInTheDocument();
    fillReason(dialog, 'Correct and complete');
    submitDialog(dialog, /endorse answer/i);
    await waitFor(() => expect(liveRegion()).toHaveTextContent('Endorsement recorded for this answer version.'));
    const call = postCall(post, 0);
    expect(call[0]).toBe(`/lms/answers/${REPLY}/endorse`);
    expect(call[1]).toMatchObject({ base_version: 2 });
    intentOf(call);
    // The page shows the server's endorsement projection for exactly version 2.
    expect(await screen.findByText('Endorsed answer (version 2)')).toBeInTheDocument();
    first.unmount();

    // The author edits the answer (or the endorser loses authority): the
    // server stops projecting the endorsement and the page follows it. The
    // unauthorized caller (no grant list) gets no endorse control.
    server.set(threadPage([rootTopic(), contribution({ version: 4, endorsed_version: null })]));
    renderPage();
    await screen.findByText(REPLY_BODY);
    expect(screen.queryByText(/endorsed answer/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /endorse answer/i })).not.toBeInTheDocument();
  });

  it('BP-BLUEPRINT-0661-PIN-AC-001: Pin an eligible contribution then change its audience or quarantine it', async () => {
    const server = serverThread(get);
    const grants = { viewer_capabilities: ['lms.discussion.pin'] };
    server.set(threadPage([rootTopic(), contribution()], grants));
    const first = renderPage();
    await screen.findByText(REPLY_BODY);

    post.mockRejectedValueOnce(lostResponse()).mockImplementationOnce(() => {
      server.set(threadPage([rootTopic(), contribution({ pinned: true, version: 4 })], grants));
      return Promise.resolve({ data: { transition_id: 'p1', operation: 'pin' } });
    });
    const dialog = openDialog(/^pin$/i, cardOf(REPLY_BODY));
    fillReason(dialog, 'Model answer');
    submitDialog(dialog, /^pin$/i);
    expect(await within(dialog).findByText(/did not complete/i)).toBeInTheDocument();
    // The retry of the same pin reuses its intent: exactly one pin transition.
    submitDialog(dialog, /^pin$/i);
    await waitFor(() => expect(liveRegion()).toHaveTextContent('Pin recorded.'));
    expect(post).toHaveBeenCalledTimes(2);
    expect(postCall(post, 0)[0]).toBe(`/lms/contributions/${REPLY}/pin`);
    expect(intentOf(postCall(post, 1))).toBe(intentOf(postCall(post, 0)));
    expect(await screen.findByText('Pinned')).toBeInTheDocument();
    first.unmount();

    // The pinned contribution is then quarantined: the pin discloses nothing.
    server.set(
      threadPage([rootTopic(), contribution({ pinned: false, state: 'quarantined', body: null, version: 5 })], grants),
    );
    const second = renderPage();
    expect(await screen.findByText(/a moderator quarantined this contribution/i)).toBeInTheDocument();
    expect(screen.queryByText(REPLY_BODY)).not.toBeInTheDocument();
    expect(screen.queryByText('Pinned')).not.toBeInTheDocument();
    second.unmount();

    // A wrong curator (no pin grant) gets no pin control.
    server.set(threadPage([rootTopic(), contribution()], { viewer_capabilities: ['lms.discussion.report'] }));
    renderPage();
    await screen.findByText(REPLY_BODY);
    expect(screen.queryByRole('button', { name: /^pin$/i })).not.toBeInTheDocument();
  });

  it('BP-BLUEPRINT-0661-REPORT-AC-001: An authorized report succeeds and a stale or unauthorized report is denied', async () => {
    const server = serverThread(get);
    server.set(threadPage([rootTopic(), contribution()], { viewer_capabilities: ['lms.discussion.report'] }));
    const first = renderPage();
    await screen.findByText(REPLY_BODY);

    post
      .mockRejectedValueOnce(lostResponse())
      .mockResolvedValueOnce({ data: { transition_id: 'r1', operation: 'report', base_version: 3 } })
      .mockRejectedValueOnce(STALE());
    let dialog = openDialog(/^report$/i, cardOf(REPLY_BODY));
    expect(within(dialog).getByText(/one report per person and version/i)).toBeInTheDocument();
    fillReason(dialog, 'Contains a phone number');
    submitDialog(dialog, /^report$/i);
    expect(await within(dialog).findByText(/did not complete/i)).toBeInTheDocument();
    // Repeating the identical request reuses its intent, so the server returns
    // the existing transition instead of creating a second one.
    submitDialog(dialog, /^report$/i);
    await waitFor(() => expect(liveRegion()).toHaveTextContent('Report recorded.'));
    const [a, b] = [postCall(post, 0), postCall(post, 1)];
    expect(a[0]).toBe(`/lms/contributions/${REPLY}/report`);
    expect(a[1]).toMatchObject({ base_version: 3, reason: 'Contains a phone number' });
    expect(intentOf(b)).toBe(intentOf(a));

    // A stale report is refused by code and nothing claims success.
    await dialogClosed();
    dialog = openDialog(/^report$/i, cardOf(REPLY_BODY));
    fillReason(dialog, 'Another report');
    submitDialog(dialog, /^report$/i);
    expect(await within(dialog).findByText(/changed after you opened it/i)).toBeInTheDocument();
    expect(intentOf(postCall(post, 2))).not.toBe(intentOf(a));
    first.unmount();

    // Unauthorized: no report grant from the server, no report control.
    server.set(threadPage([rootTopic(), contribution()]));
    renderPage();
    await screen.findByText(REPLY_BODY);
    expect(screen.queryByRole('button', { name: /^report$/i })).not.toBeInTheDocument();
  });
});
