import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Rows BP-BLUEPRINT-0651-001 (US-68.2 / FR-002) and BP-BLUEPRINT-0652-001
// (US-68.3 / FR-003). Every read and write goes through backendApi.
const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

import ForumDetail from '@/pages/lms/ForumDetail';

const FORUM = '55555555-5555-4555-8555-555555555555';
const TOPIC = '88888888-8888-4888-8888-888888888888';

const activeForum = {
  id: FORUM,
  organization_id: 'school-1',
  course_offering_id: null,
  class_id: 'class-7a',
  title: 'Class 7A forum',
  description: null,
  lifecycle_state: 'active',
  lifecycle_version: 3,
  created_by: 'someone',
  created_at: '2026-11-10T00:00:00.000Z',
  capabilities: { can_review: false, can_publish: false, can_manage: false },
};

const para = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });

function reply(id: string, over: Record<string, unknown> = {}) {
  return {
    id,
    topic_id: TOPIC,
    topic_version: 1,
    parent_reply_id: null,
    current_version: 1,
    endorsement_state: 'none',
    endorsed_version: null,
    state_version: 1,
    author_id: 'author',
    body: { type: 'doc', content: [para(`Answer ${id}`)] },
    body_html: `<p>Answer ${id}</p>`,
    created_at: '2026-11-10T02:00:00.000Z',
    ...over,
  };
}

function topic(over: Record<string, unknown> = {}) {
  return {
    id: TOPIC,
    forum_id: FORUM,
    current_version: 1,
    pin_state: 'unpinned',
    lock_state: 'open',
    state_version: 4,
    title: 'Question',
    body: {
      type: 'doc',
      content: [
        para('<script>alert(1)</script>'),
        { type: 'script', content: [para('inside script')] },
        { type: 'image', src: 'x', onerror: 'alert(1)' },
        { type: 'paragraph', content: [{ type: 'link', href: 'javascript:alert(1)', content: [] }] },
      ],
    },
    body_html: '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>',
    author_id: 'author',
    created_at: '2026-11-10T01:00:00.000Z',
    counters: { views: 1_000_000, replies: 0 },
    capabilities: { can_pin: false, can_lock: false, can_endorse: false },
    replies: [],
    next_reply_cursor: null,
    ...over,
  };
}

const refusal = (code: string, status: number) =>
  Object.assign(new Error(code), { response: { status, data: { error: { code } } } });

function routeGets(topicResult: () => Promise<unknown>) {
  get.mockImplementation((url: string) =>
    url === '/lms/forums'
      ? Promise.resolve({ data: { items: [activeForum], next_cursor: null } })
      : topicResult(),
  );
}

function renderAt(path: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/lms/forums/:forumId" element={<ForumDetail />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function confirmReason(confirmLabel: string, reason = 'Recorded reason') {
  const dialog = await screen.findByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText(/reason/i), { target: { value: reason } });
  fireEvent.click(within(dialog).getByRole('button', { name: confirmLabel }));
}

describe('BPB-LMS-FORUM-MODEL D4 joined journey', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('BP-BLUEPRINT-0651-AC-001: Spoof a topic author audience or use a view count to grant access', async () => {
    // A non-member reads the topic: 403 and 404 render the same neutral state.
    for (const status of [403, 404]) {
      routeGets(() => Promise.reject(refusal(status === 403 ? 'AUTH.CAPABILITY.REQUIRED' : 'RESOURCE.NOT_FOUND', status)));
      const view = renderAt(`/lms/forums/${FORUM}?topic=${TOPIC}`);
      expect(await screen.findByTestId('forum-denied')).toHaveTextContent('This item is not available');
      expect(screen.queryByText('Question')).not.toBeInTheDocument();
      view.unmount();
    }

    // A high view count grants nothing: no moderation controls without the
    // server capability, and hostile rich text renders inert.
    routeGets(() => Promise.resolve({ data: topic() }));
    let view = renderAt(`/lms/forums/${FORUM}?topic=${TOPIC}`);
    expect(await screen.findByRole('heading', { name: 'Question' })).toBeInTheDocument();
    expect(screen.getByText('<script>alert(1)</script>')).toBeInTheDocument();
    expect(screen.queryByText('inside script')).not.toBeInTheDocument();
    const article = screen.getByRole('article');
    expect(article.querySelector('script, img, a, iframe')).toBeNull();
    expect(article.innerHTML).not.toMatch(/onerror|javascript:/);
    expect(screen.getByText(/1,000,000 views/)).toBeInTheDocument();
    expect(screen.queryByRole('toolbar', { name: 'Topic moderation' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /pin topic|lock topic/i })).not.toBeInTheDocument();
    view.unmount();

    // With the capability, pin is an attributable transition on the current
    // state_version, announced in a live region.
    routeGets(() =>
      Promise.resolve({ data: topic({ capabilities: { can_pin: true, can_lock: true, can_endorse: false } }) }),
    );
    post.mockResolvedValueOnce({ data: { id: TOPIC, pin_state: 'pinned' } });
    view = renderAt(`/lms/forums/${FORUM}?topic=${TOPIC}`);
    const toolbar = await screen.findByRole('toolbar', { name: 'Topic moderation' });
    expect(within(toolbar).getByRole('button', { name: 'Lock topic' })).toBeInTheDocument();
    fireEvent.click(within(toolbar).getByRole('button', { name: 'Pin topic' }));
    await confirmReason('Pin topic', 'Exam revision thread');
    await waitFor(() => expect(screen.getByTestId('forum-live-region')).toHaveTextContent('Topic pinned.'));
    const [pinPath, pinBody, pinConfig] = post.mock.calls[0];
    expect(pinPath).toBe(`/lms/topics/${TOPIC}/pin`);
    expect(pinBody).toEqual({ base_version: 4, reason: 'Exam revision thread', intent_id: expect.any(String) });
    expect(pinConfig.headers['Idempotency-Key']).toBe(pinBody.intent_id);
    view.unmount();

    // A new topic sends only title and the allowlist document: no author,
    // audience or counter claim ever leaves the client.
    routeGets(() => Promise.resolve({ data: topic({ id: 'new-topic' }) }));
    post.mockReset();
    post.mockResolvedValueOnce({ data: { id: 'new-topic', forum_id: FORUM } });
    renderAt(`/lms/forums/${FORUM}`);
    fireEvent.change(await screen.findByLabelText(/topic title/i), { target: { value: 'Homework 3' } });
    fireEvent.change(screen.getByLabelText('Topic text'), { target: { value: 'Is **this** right?' } });
    expect(screen.getByTestId('forum-size-counter')).toHaveTextContent(/of 65,536 bytes used/);
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    const preview = screen.getByRole('region', { name: /topic text preview/i });
    expect(within(preview).getByText('this').tagName).toBe('STRONG');
    expect(screen.getByRole('toolbar', { name: /topic text formatting/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Post topic' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [topicPath, topicBody, topicConfig] = post.mock.calls[0];
    expect(topicPath).toBe(`/lms/forums/${FORUM}/topics`);
    expect(Object.keys(topicBody).sort()).toEqual(['body', 'intent_id', 'title']);
    expect(topicBody.body).toEqual({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Is ' },
            { type: 'text', text: 'this', marks: [{ type: 'bold' }] },
            { type: 'text', text: ' right?' },
          ],
        },
      ],
    });
    expect(topicConfig.headers['Idempotency-Key']).toBe(topicBody.intent_id);
    await waitFor(() => expect(get).toHaveBeenCalledWith('/lms/topics/new-topic', { params: { limit: 100 } }));
  });

  it('BP-BLUEPRINT-0652-AC-001: Use a teacher title to endorse an answer or reveal a safeguarding report', async () => {
    const replies = [
      reply('r1', { current_version: 2, endorsement_state: 'endorsed', endorsed_version: 2, state_version: 3 }),
      reply('r2', { current_version: 1, endorsement_state: 'none', endorsed_version: null, state_version: 2 }),
    ];
    // Teacher title, no endorse capability: badge for the endorsed version
    // only, nothing for the revoked one, no endorse control, no safeguarding UI.
    routeGets(() => Promise.resolve({ data: topic({ replies }) }));
    let view = renderAt(`/lms/forums/${FORUM}?topic=${TOPIC}`);
    expect(await screen.findByText('Endorsed answer (version 2)')).toBeInTheDocument();
    expect(screen.getAllByText(/endorsed answer/i)).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /endorse/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/safeguarding/i)).not.toBeInTheDocument();
    view.unmount();

    // With can_endorse the server still decides: a typed denial changes nothing.
    routeGets(() =>
      Promise.resolve({ data: topic({ replies, capabilities: { can_pin: false, can_lock: false, can_endorse: true } }) }),
    );
    post.mockRejectedValueOnce(refusal('AUTH.CAPABILITY.REQUIRED', 403));
    view = renderAt(`/lms/forums/${FORUM}?topic=${TOPIC}`);
    fireEvent.click(await screen.findByRole('button', { name: 'Endorse this answer' }));
    await confirmReason('Endorse', 'Correct and complete');
    expect(await screen.findByText('You do not have permission for this action.')).toBeInTheDocument();
    const [endorsePath, endorseBody, endorseConfig] = post.mock.calls[0];
    expect(endorsePath).toBe('/lms/replies/r2/endorse');
    expect(endorseBody).toEqual({
      reply_version: 1,
      base_version: 2,
      reason: 'Correct and complete',
      intent_id: expect.any(String),
    });
    expect(endorseConfig.headers['Idempotency-Key']).toBe(endorseBody.intent_id);
    expect(screen.getAllByText(/endorsed answer \(version/i)).toHaveLength(1);
    view.unmount();

    // Revoking names the exact endorsed version and is announced.
    post.mockReset();
    post.mockResolvedValueOnce({ data: { ...replies[0], endorsement_state: 'none', endorsed_version: null } });
    renderAt(`/lms/forums/${FORUM}?topic=${TOPIC}`);
    fireEvent.click(await screen.findByRole('button', { name: 'Revoke endorsement' }));
    await confirmReason('Revoke', 'Superseded by a better answer');
    await waitFor(() => expect(screen.getByTestId('forum-live-region')).toHaveTextContent('Endorsement revoked.'));
    const [revokePath, revokeBody] = post.mock.calls[0];
    expect(revokePath).toBe('/lms/replies/r1/endorse/revoke');
    expect(revokeBody).toEqual(expect.objectContaining({ reply_version: 2, base_version: 3 }));
  });
});
