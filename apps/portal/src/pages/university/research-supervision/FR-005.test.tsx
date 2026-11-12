import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PanelReviewForm } from './PanelReviewForm';
import { PROJECT_ID, REVIEW_ID, UUID_PATTERN, apiError, lastPost, version } from './research-supervision.test-utils';

// Row FR-005 (BP-BLUEPRINT-0597-001): a currently authorized panel approves,
// requires revision, rejects or refers the exact proposal version with reasoned,
// minimum-disclosure feedback; wrong authority, stale version or undisclosed
// conflict deny; appeal keeps the original outcome and implies no collection.

const { post, get } = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { post, get } }));

const VERSIONS = [version(1), version(2)];

function reviewResponse(decision: string, appeal: string, audiences: string[] = []) {
  return {
    data: { id: REVIEW_ID, project_id: PROJECT_ID, examined_version: 2, decision, appeal_state: appeal, feedback_audiences: audiences, created_at: '2026-11-12T10:00:00.000Z' },
  };
}

async function decide(label: RegExp, reasons = 'Sampling frame is unclear') {
  const user = userEvent.setup();
  await user.click(screen.getByRole('radio', { name: label }));
  await user.type(screen.getByLabelText(/reasons \(one per line\)/i), reasons);
  return user;
}

describe('FR-005 panel decisions are reasoned, version-bound and appealable', () => {
  beforeEach(() => {
    post.mockReset();
    get.mockReset();
  });

  it('offers the four decisions and keeps submit disabled until a reason is given', async () => {
    render(<PanelReviewForm projectId={PROJECT_ID} versions={VERSIONS} online />);
    for (const name of [/^approved/i, /revision required/i, /^rejected/i, /referred for ethics review/i]) {
      expect(screen.getByRole('radio', { name })).toBeInTheDocument();
    }
    await userEvent.setup().click(screen.getByRole('radio', { name: /^rejected/i }));
    expect(screen.getByRole('button', { name: /record decision/i })).toBeDisabled();
    expect(screen.getByText(/give at least one reason/i)).toBeInTheDocument();
  });

  it('binds the current version, releases reasons to no audience by default and sends the intent as Idempotency-Key', async () => {
    post.mockResolvedValueOnce(reviewResponse('reject', 'open'));
    render(<PanelReviewForm projectId={PROJECT_ID} versions={VERSIONS} online />);
    const user = await decide(/^rejected/i);
    await user.click(screen.getByRole('button', { name: /record decision/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const { url, body, headers } = lastPost(post);
    expect(url).toBe(`/university/research/${PROJECT_ID}/reviews`);
    expect(body).toMatchObject({ examined_version: 2, decision: 'reject', reasons: ['Sampling frame is unclear'], feedback_audiences: [] });
    expect(body.intent_id).toMatch(UUID_PATTERN);
    expect(headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText(/appeal open: this outcome can be appealed/i)).toBeInTheDocument();
    expect(screen.getByText(/keeps this original outcome/i)).toBeInTheDocument();
    expect(screen.getByText(/does not give permission to collect data/i)).toBeInTheDocument();
  });

  it('shows a 403 AUTHORITY_MISSING as denied and names the missing decision', async () => {
    post.mockRejectedValueOnce(apiError(403, 'RESEARCH.AUTHORITY.MISSING', { pendingDecision: 'panel review authority' }));
    render(<PanelReviewForm projectId={PROJECT_ID} versions={VERSIONS} online />);
    const user = await decide(/revision required/i);
    await user.click(screen.getByRole('button', { name: /record decision/i }));
    expect(await screen.findByText(/access denied/i)).toBeInTheDocument();
    expect(screen.getByText(/missing decision: panel review authority/i)).toBeInTheDocument();
  });

  it('warns that an older version will be refused and shows the version conflict in words', async () => {
    post.mockRejectedValueOnce(apiError(409, 'RESEARCH.VERSION.CONFLICT', { currentVersion: 2 }));
    render(<PanelReviewForm projectId={PROJECT_ID} versions={VERSIONS} online />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('combobox', { name: /examined proposal version/i }));
    await user.click(await screen.findByRole('option', { name: /version 1/i }));
    expect(screen.getByText(/only the current version \(2\) can be decided/i)).toBeInTheDocument();
    await decide(/^approved/i, 'Clear aims');
    await user.click(screen.getByRole('button', { name: /record decision/i }));
    expect(await screen.findByText(/the proposal changed elsewhere/i)).toBeInTheDocument();
    expect(lastPost(post).body.examined_version).toBe(1);
  });

  it('shows an undisclosed conflict refusal in words', async () => {
    post.mockRejectedValueOnce(apiError(409, 'RESEARCH.CONFLICT.OF_INTEREST'));
    render(<PanelReviewForm projectId={PROJECT_ID} versions={VERSIONS} online />);
    const user = await decide(/^approved/i, 'Sound design');
    await user.click(screen.getByRole('button', { name: /record decision/i }));
    expect(await screen.findByText(/a conflict of interest was declared or detected/i)).toBeInTheDocument();
  });

  it('reads released reasons only for an audience the decision named', async () => {
    post.mockResolvedValueOnce(reviewResponse('require_revision', 'open', ['supervisor_assigned']));
    get.mockResolvedValueOnce({ data: { review: reviewResponse('require_revision', 'open', ['supervisor_assigned']).data, audience: 'supervisor_assigned', reasons: ['Sampling frame is unclear'], appeal_state: 'open' } });
    render(<PanelReviewForm projectId={PROJECT_ID} versions={VERSIONS} online />);
    const user = await decide(/revision required/i);
    await user.click(screen.getByRole('checkbox', { name: /assigned supervisor/i }));
    await user.click(screen.getByRole('button', { name: /record decision/i }));
    await user.click(await screen.findByRole('button', { name: /show released reasons/i }));
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(get.mock.calls[0][0]).toBe(`/university/research/${PROJECT_ID}/reviews/${REVIEW_ID}/feedback`);
    expect(get.mock.calls[0][1].params).toEqual({ audience: 'supervisor_assigned' });
    expect(await screen.findByRole('list', { name: /reasons released to assigned supervisor/i })).toHaveTextContent('Sampling frame is unclear');
  });

  it('disables submission offline', async () => {
    render(<PanelReviewForm projectId={PROJECT_ID} versions={VERSIONS} online={false} />);
    await decide(/^rejected/i);
    expect(screen.getByRole('button', { name: /record decision/i })).toBeDisabled();
  });
});
