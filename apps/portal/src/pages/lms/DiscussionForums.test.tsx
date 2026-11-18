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
    transition_id: '33333333-3333-4333-8333-333333333333',
    operation: 'draft',
    object_kind: 'topic',
    object_id: TOPIC_ID,
    base_version: 0,
    result_version: 1,
    recorded_at: '2026-11-12T10:00:00.000Z',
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
  fireEvent.change(within(dialog).getByLabelText(/topic text/i), { target: { value: text } });
  fireEvent.click(within(dialog).getByRole('button', { name: /save draft/i }));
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

  it('BP-BLUEPRINT-0660-AC-001: Revoke a course participant between topic draft and publication', async () => {
    // Scenario 1: P drafts, is revoked, and the publication is denied; the draft is retained.
    post
      .mockResolvedValueOnce({ data: draftView() })
      .mockRejectedValueOnce(denial('LMS.DISCUSSION.AUDIENCE_DENIED', 403));
    const first = renderPage(<DiscussionForums />);
    await draftTopic('What did you learn this week?');

    expect(post).toHaveBeenNthCalledWith(
      1,
      `/lms/forums/${FORUM_ID}/topics`,
      { intent_id: expect.any(String), body: 'What did you learn this week?' },
      { headers: { 'Idempotency-Key': expect.any(String) } },
    );
    const [, draftBody, draftConfig] = post.mock.calls[0];
    expect(draftConfig.headers['Idempotency-Key']).toBe(draftBody.intent_id);

    fireEvent.click(screen.getByRole('button', { name: /publish topic/i }));
    const alert = await screen.findByText(/publication was denied/i);
    expect(alert.textContent).toMatch(/draft and its history are kept/i);
    expect(alert.closest('[data-error-code]')?.getAttribute('data-error-code')).toBe(
      'LMS.DISCUSSION.AUDIENCE_DENIED',
    );
    const [publishPath, publishBody, publishConfig] = post.mock.calls[1];
    expect(publishPath).toBe(`/lms/topics/${TOPIC_ID}/publish`);
    expect(publishBody).toEqual({ intent_id: expect.any(String), base_version: 1 });
    expect(publishConfig.headers['Idempotency-Key']).toBe(publishBody.intent_id);
    expect(publishBody.intent_id).not.toBe(draftBody.intent_id);
    // The denial is terminal for this version: the control cannot re-send it.
    expect(screen.getByRole('button', { name: /publish topic/i })).toBeDisabled();
    expect(post).toHaveBeenCalledTimes(2);
    first.unmount();

    // Scenario 2: a still-current author publishes; the browser sends no audience,
    // so a learner removed before publication cannot be smuggled into it.
    post.mockReset();
    post
      .mockResolvedValueOnce({ data: draftView() })
      .mockResolvedValueOnce({
        data: { ...draftView(), operation: 'publish', base_version: 1, result_version: 2 },
      });
    renderPage(<DiscussionForums />);
    await draftTopic('Share one question about chapter 2.');
    fireEvent.click(screen.getByRole('button', { name: /publish topic/i }));
    expect(
      await screen.findByText(/published \(version 2\)\. the audience was derived by the server/i),
    ).toBeInTheDocument();
    const sent = post.mock.calls[1][1] as Record<string, unknown>;
    expect(Object.keys(sent).sort()).toEqual(['base_version', 'intent_id']);
    expect(screen.getByRole('button', { name: /^published$/i })).toBeDisabled();
  });
});
