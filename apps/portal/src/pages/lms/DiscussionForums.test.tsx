import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Feature 67 D4 joined journey (FR-001, US-67.1): the portal drafts a topic,
// then publishes it with only the draft version and a durable intent. The
// audience is never chosen or sent by the browser; the server re-derives it
// and a revoked author's publication is shown as denied by its error code.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { post, get, put: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => null }) }));

const FORUM_ID = '11111111-1111-4111-8111-111111111111';
const TOPIC_ID = '22222222-2222-4222-8222-222222222222';

// The forum list is the server's GET /lms/forums answer; the server grants
// topic draft and publish on this forum.
const FORUM_PAGE = {
  items: [
    {
      id: FORUM_ID,
      title: 'Week 1 Discussion',
      description: 'Introductions',
      class_id: '33333333-3333-4333-8333-000000000001',
      created_at: '2026-11-01T00:00:00.000Z',
      forum_locked: false,
      course_id: '44444444-4444-4444-8444-444444444444',
      course_title: 'Form 2 Biology',
      viewer_capabilities: ['lms.discussion.topic.draft', 'lms.discussion.topic.publish'],
    },
  ],
  next_cursor: null,
};

function serveForums() {
  get.mockImplementation((url: string) =>
    url === '/lms/forums' ? Promise.resolve({ data: FORUM_PAGE }) : Promise.reject(new Error(`unexpected ${url}`)),
  );
}

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

import DiscussionForums from './DiscussionForums';

function draftView() {
  return {
    id: TOPIC_ID,
    forum_id: FORUM_ID,
    current_version: 1,
    pin_state: 'unpinned',
    lock_state: 'open',
    state_version: 1,
  };
}

function denial(code: string, status: number) {
  return Object.assign(new Error(code), {
    response: { status, data: { success: false, data: null, error: { code, message: 'denied' } } },
  });
}

function renderPage(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

async function draftTopic(text: string) {
  const trigger = await screen.findByRole('button', { name: /new topic/i });
  fireEvent.click(trigger);
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).queryByLabelText(/audience|visible to|members/i)).toBeNull();
  fireEvent.change(within(dialog).getByLabelText(/topic title/i), { target: { value: 'Week 1' } });
  fireEvent.change(within(dialog).getByLabelText(/topic text/i), { target: { value: text } });
  fireEvent.click(within(dialog).getByRole('button', { name: /save topic/i }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await waitFor(() => expect(trigger).toHaveFocus());
  return trigger;
}

describe('BPB-LMS-DISCUSSION-UNLOCKING D4 joined journey', () => {
  beforeEach(() => {
    post.mockReset();
    get.mockReset();
    serveForums();
  });

  it('lists the forums from GET /lms/forums with no legacy create-forum control', async () => {
    renderPage(<DiscussionForums />);
    expect(await screen.findByText('Week 1 Discussion')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/lms/forums', { params: { limit: 25 } });
    expect(screen.queryByRole('button', { name: /create forum/i })).toBeNull();
    expect(screen.queryByText(/coming soon/i)).toBeNull();
  });

  // OP-DEDUP-FU-PORTAL-TOPICS: POST /lms/forums/:forumId/topics is served by the
  // feature 68 topic model, which creates the topic with a server-derived
  // audience and has no separate draft/publication step. The feature 67
  // revoke-between-draft-and-publication journey (BP-BLUEPRINT-0660-AC-001)
  // is recorded as a stranded operation in duplicate-routes.md.
  it('OP-DEDUP-FU-PORTAL-TOPICS: creates a feature 68 topic with title, rich-text body and one intent, never an audience', async () => {
    post.mockResolvedValueOnce({ data: draftView() });
    renderPage(<DiscussionForums />);
    await draftTopic('What did you learn this week?');
    expect(post).toHaveBeenCalledTimes(1);
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe(`/lms/forums/${FORUM_ID}/topics`);
    expect(Object.keys(body).sort()).toEqual(['body', 'intent_id', 'title']);
    expect(body.title).toBe('Week 1');
    expect(body.body).toEqual({
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'What did you learn this week?' }] }],
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(screen.queryByRole('button', { name: /publish topic/i })).toBeNull();
  });
});
