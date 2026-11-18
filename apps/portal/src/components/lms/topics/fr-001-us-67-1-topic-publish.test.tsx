import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Rows FR-001 and US-67.1 (BP-BLUEPRINT-0660-001): a topic is drafted, then
// published by a separate transition that carries only the draft version and
// a durable intent. The server derives the audience; the portal shows a
// revoked-author or stale-base denial by its error code, keeps one intent per
// user action across retries, renders disabled-operation codes as unavailable
// and queues nothing while offline.

const { post } = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { post, get: vi.fn(), put: vi.fn() } }));

import { PublishTopicButton } from './PublishTopicButton';
import { TopicDraftDialog } from './TopicDraftDialog';

const FORUM_ID = '11111111-1111-4111-8111-111111111111';
const TOPIC_ID = '22222222-2222-4222-8222-222222222222';

function failure(code: string, status: number) {
  return Object.assign(new Error(code), {
    response: { status, data: { success: false, data: null, error: { code, message: 'refused' } } },
  });
}

function withClient(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => value });
}

describe('FR-001 / US-67.1 topic draft and publication (portal)', () => {
  beforeEach(() => {
    post.mockReset();
    setOnline(true);
  });
  afterEach(() => setOnline(true));

  it('OP-DEDUP-FU-PORTAL-TOPICS: saves a feature 68 topic with one intent, reusing it when the same text is retried', async () => {
    post.mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce({
      data: { id: TOPIC_ID, forum_id: FORUM_ID, current_version: 1, pin_state: 'unpinned', lock_state: 'open', state_version: 1 },
    });
    const onDrafted = vi.fn();
    withClient(
      <TopicDraftDialog open forumId={FORUM_ID} forumTitle="Week 1" onClose={vi.fn()} onDrafted={onDrafted} />,
    );
    const save = screen.getByRole('button', { name: /save topic/i });
    expect(save).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/topic text/i), { target: { value: 'Hello class' } });
    expect(save).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/topic title/i), { target: { value: 'Week 1' } });
    fireEvent.click(save);
    await screen.findByText(/did not complete/i);
    fireEvent.click(screen.getByRole('button', { name: /save topic/i }));
    await waitFor(() => expect(onDrafted).toHaveBeenCalledTimes(1));

    const [firstBody, secondBody] = [post.mock.calls[0][1], post.mock.calls[1][1]];
    expect(firstBody).toEqual({
      intent_id: expect.any(String),
      title: 'Week 1',
      body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hello class' }] }] },
    });
    expect(secondBody.intent_id).toBe(firstBody.intent_id);
    expect(post.mock.calls[1][2]).toEqual({ headers: { 'Idempotency-Key': firstBody.intent_id } });
    expect(Object.keys(firstBody)).not.toContain('audience');
  });

  it('shows a revoked-author denial by code and keeps the draft', async () => {
    post.mockRejectedValueOnce(failure('LMS.DISCUSSION.AUDIENCE_DENIED', 403));
    withClient(<PublishTopicButton topicId={TOPIC_ID} baseVersion={1} />);
    fireEvent.click(screen.getByRole('button', { name: /publish topic/i }));
    expect(await screen.findByText(/publication was denied/i)).toBeInTheDocument();
    expect(screen.getByText(/draft and its history are kept/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /publish topic/i })).toBeDisabled();
    expect(post).toHaveBeenCalledWith(
      `/lms/topics/${TOPIC_ID}/publish`,
      { intent_id: expect.any(String), base_version: 1 },
      { headers: { 'Idempotency-Key': expect.any(String) } },
    );
  });

  it('shows a stale-base denial by code without re-sending', async () => {
    post.mockRejectedValueOnce(failure('LMS.MODERATION.STALE_VERSION', 409));
    withClient(<PublishTopicButton topicId={TOPIC_ID} baseVersion={3} />);
    fireEvent.click(screen.getByRole('button', { name: /publish topic/i }));
    expect(await screen.findByText(/changed since you opened it/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /publish topic/i }));
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('renders every disabled-operation and release code as unavailable', async () => {
    for (const code of ['RELEASE_AUTHORITY_UNAVAILABLE', 'RELEASE.OPERATION.DISABLED', 'RELEASE.AUTHORITY.UNAVAILABLE']) {
      post.mockReset();
      post.mockRejectedValueOnce(failure(code, code === 'RELEASE.OPERATION.DISABLED' ? 404 : 503));
      const view = withClient(<PublishTopicButton topicId={TOPIC_ID} baseVersion={1} />);
      fireEvent.click(screen.getByRole('button', { name: /publish topic/i }));
      expect(await screen.findByText(/not available for your school yet/i)).toBeInTheDocument();
      view.unmount();
    }
  });

  it('queues nothing while offline', () => {
    setOnline(false);
    withClient(<PublishTopicButton topicId={TOPIC_ID} baseVersion={1} />);
    const button = screen.getByRole('button', { name: /publish topic/i });
    expect(button).toBeDisabled();
    expect(screen.getByText(/nothing is queued/i)).toBeInTheDocument();
    fireEvent.click(button);
    expect(post).not.toHaveBeenCalled();
  });
});
