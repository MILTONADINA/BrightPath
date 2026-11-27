import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Rows FR-001 and US-67.1 (BP-BLUEPRINT-0660-001): the portal lists only the
// forums and published topics the server returns for the caller's current
// audience (server-filtered, keyset-paged), never filters for authority
// itself, offers topic drafting only with the server's exact capability, and
// answers "denied" and "not found" with one neutral state (no existence leak).

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post, put: vi.fn() } }));

import { ForumList } from './ForumList';
import ForumDetail from '@/pages/lms/ForumDetail';

const FORUM = '10000000-0000-4000-8000-000000000001';
const TOPIC_A = '20000000-0000-4000-8000-00000000000a';
const TOPIC_B = '20000000-0000-4000-8000-00000000000b';
const AUTHOR = '40000000-0000-4000-8000-000000000004';

function forum(over: Record<string, unknown> = {}) {
  return {
    id: FORUM,
    title: 'Form 2 Biology',
    description: 'Course discussion',
    class_id: '30000000-0000-4000-8000-000000000003',
    created_at: '2026-11-01T00:00:00.000Z',
    forum_locked: false,
    course_id: null,
    course_title: null,
    viewer_capabilities: [],
    ...over,
  };
}

function refusal(code: string, status: number) {
  return Object.assign(new Error(code), {
    response: { status, data: { success: false, error: { code, message: 'refused' } } },
  });
}

function withClient(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

function renderDetail(search = '') {
  return withClient(
    <MemoryRouter initialEntries={[`/lms/forums/${FORUM}${search}`]}>
      <Routes>
        <Route path="/lms/forums/:forumId" element={<ForumDetail />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('FR-001 / US-67.1 forum and topic lists', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('renders the server forum list and offers "New topic" only with the exact draft capability', async () => {
    get.mockResolvedValueOnce({
      data: {
        items: [
          forum(),
          forum({ id: '10000000-0000-4000-8000-000000000002', title: 'Form 3 Chemistry', viewer_capabilities: ['lms.discussion.topic.draft'] }),
          forum({ id: '10000000-0000-4000-8000-000000000003', title: 'Form 4 Physics', viewer_capabilities: ['teacher', 'lms.discussion.*'] }),
        ],
        next_cursor: null,
      },
    });
    withClient(<ForumList onOpen={vi.fn()} />);
    expect(await screen.findByText('Form 2 Biology')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/lms/forums', { params: { limit: 25 } });
    // Missing list, role labels and wildcards grant nothing: one control only.
    expect(screen.getAllByRole('button', { name: /new topic/i })).toHaveLength(1);
    expect(screen.getAllByRole('article')).toHaveLength(3);
  });

  it('pages with the server keyset cursor and never more than 100 per page', async () => {
    const cursor = { after_created_at: '2026-11-01T00:00:00.000Z', after_id: FORUM };
    get
      .mockResolvedValueOnce({ data: { items: [forum()], next_cursor: cursor } })
      .mockResolvedValueOnce({ data: { items: [forum({ id: TOPIC_A, title: 'Second page forum' })], next_cursor: null } });
    withClient(<ForumList onOpen={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: /load more forums/i }));
    expect(await screen.findByText('Second page forum')).toBeInTheDocument();
    expect(get).toHaveBeenLastCalledWith('/lms/forums', { params: { limit: 25, ...cursor } });
    expect(screen.queryByRole('button', { name: /load more forums/i })).not.toBeInTheDocument();
  });

  it('shows "No topics yet." when the server returns no forums', async () => {
    get.mockResolvedValueOnce({ data: { items: [], next_cursor: null } });
    withClient(<ForumList onOpen={vi.fn()} />);
    expect(await screen.findByText('No topics yet.')).toBeInTheDocument();
  });

  it('answers a 403 and a 404 with the same denied text', async () => {
    get.mockRejectedValueOnce(refusal('FORBIDDEN', 403));
    const first = withClient(<ForumList onOpen={vi.fn()} />);
    const a = (await screen.findByText(/not available to you/i)).textContent;
    first.unmount();
    get.mockRejectedValueOnce(refusal('LMS.DISCUSSION.NOT_FOUND', 404));
    withClient(<ForumList onOpen={vi.fn()} />);
    const b = (await screen.findByText(/not available to you/i)).textContent;
    expect(b).toBe(a);
  });

  it('shows an error Alert with a retry for an uncoded failure', async () => {
    get.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce({ data: { items: [forum()], next_cursor: null } });
    withClient(<ForumList onOpen={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: /try again/i }));
    expect(await screen.findByText('Form 2 Biology')).toBeInTheDocument();
  });

  it('lists the forum topics from the server and opens the selected thread', async () => {
    get.mockImplementation((url: string) => {
      if (url === `/lms/forums/${FORUM}/topics`) {
        return Promise.resolve({
          data: {
            items: [
              { id: TOPIC_A, forum_id: FORUM, author_id: AUTHOR, created_at: '2026-11-02T08:00:00.000Z', excerpt: 'Photosynthesis questions', published: true, locked: false, version: 2 },
              { id: TOPIC_B, forum_id: FORUM, author_id: AUTHOR, created_at: '2026-11-01T08:00:00.000Z', excerpt: 'My draft question', published: false, locked: true, version: 1 },
            ],
            next_cursor: null,
          },
        });
      }
      if (url === `/lms/topics/${TOPIC_A}/contributions`) {
        return Promise.resolve({ data: { items: [], next_cursor: null, viewer_capabilities: [] } });
      }
      return Promise.reject(new Error(`unexpected ${url}`));
    });
    renderDetail();
    const first = await screen.findByRole('button', { name: /photosynthesis questions/i });
    expect(get).toHaveBeenCalledWith(`/lms/forums/${FORUM}/topics`, { params: { limit: 25 } });
    // The caller's own draft is labelled in text; lock state is text, not colour.
    expect(screen.getByText('Your draft (not published)')).toBeInTheDocument();
    expect(screen.getByText('Locked')).toBeInTheDocument();
    expect(screen.getByText(/choose a topic/i)).toBeInTheDocument();

    fireEvent.click(first);
    await waitFor(() => expect(first).toHaveAttribute('aria-current', 'true'));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Discussion' })).toHaveFocus());
    expect(await screen.findByText('No topics yet.')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(`/lms/topics/${TOPIC_A}/contributions`, expect.anything());
    // No reply grant from the server: no composer (deny by default).
    expect(screen.queryByRole('textbox', { name: /your reply/i })).not.toBeInTheDocument();
  });

  it('shows "No topics yet." for a forum with no visible topics', async () => {
    get.mockResolvedValueOnce({ data: { items: [], next_cursor: null } });
    renderDetail();
    expect(await screen.findByText('No topics yet.')).toBeInTheDocument();
  });

  it('answers a denied topic list and a malformed forum id with the same neutral state', async () => {
    get.mockRejectedValueOnce(refusal('LMS.DISCUSSION.AUDIENCE_DENIED', 403));
    const first = renderDetail();
    const a = (await screen.findByText(/not available to you/i)).textContent;
    first.unmount();
    get.mockReset();
    withClient(
      <MemoryRouter initialEntries={['/lms/forums/not-a-forum']}>
        <Routes>
          <Route path="/lms/forums/:forumId" element={<ForumDetail />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText(/not available to you/i).textContent).toBe(a);
    expect(get).not.toHaveBeenCalled();
  });
});
