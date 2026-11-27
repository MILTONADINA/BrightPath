import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProgressCheckInForm } from './ProgressCheckInForm';
import { PROJECT_ID, UUID_PATTERN, apiError, lastPost } from './research-supervision.test-utils';

// Row FR-008 (BP-BLUEPRINT-0598-001): supervision check-ins are recorded at the
// programme's approved frequency (no quarterly default) with minimum audience
// and purpose disclosure; revoked scope exposes the required review.

const { post, get } = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { post, get } }));

function recorded(overrides: Record<string, unknown> = {}) {
  return {
    data: {
      id: 'p1', tenant_id: 't', organization_id: 'o', project_id: PROJECT_ID, rule_id: 'r1', rule_version: 2,
      frequency_days: 45, audience: ['student_self', 'supervisor_assigned'], summary: 'Chapter 2 drafted',
      next_due_at: '2026-12-27T10:00:00.000Z', recorded_by: 's1', recorded_at: '2026-11-12T10:00:00.000Z',
      intent_id: 'i', intent_digest: 'd', ...overrides,
    },
  };
}

describe('FR-008 progress check-ins follow the programme rule', () => {
  beforeEach(() => {
    post.mockReset();
    get.mockReset();
  });

  it('sends only the summary with an intent and Idempotency-Key; the frequency comes back from the rule', async () => {
    post.mockResolvedValueOnce(recorded());
    const user = userEvent.setup();
    render(<ProgressCheckInForm projectId={PROJECT_ID} online />);
    await user.type(screen.getByLabelText(/progress summary/i), 'Chapter 2 drafted');
    await user.click(screen.getByRole('button', { name: /record check-in/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const { url, body, headers } = lastPost(post);
    expect(url).toBe(`/university/research/${PROJECT_ID}/progress`);
    expect(Object.keys(body).sort()).toEqual(['intent_id', 'summary']);
    expect(body.intent_id).toMatch(UUID_PATTERN);
    expect(headers['Idempotency-Key']).toBe(body.intent_id);
    const success = await screen.findByText(/check-in recorded under progress rule version 2/i);
    expect(success).toHaveTextContent('every 45 days');
    expect(success).toHaveTextContent(/visible to the student and the assigned supervisor/i);
    expect(screen.queryByText(/quarter/i)).not.toBeInTheDocument();
  });

  it('shows a missing programme rule as pending rather than assuming a frequency', async () => {
    post.mockRejectedValueOnce(apiError(409, 'RESEARCH.RULE.NOT_CONFIGURED', { pendingDecision: 'programme progress rule' }));
    const user = userEvent.setup();
    render(<ProgressCheckInForm projectId={PROJECT_ID} online />);
    await user.type(screen.getByLabelText(/progress summary/i), 'Fieldwork planning');
    await user.click(screen.getByRole('button', { name: /record check-in/i }));
    expect(await screen.findByText(/waiting for programme progress rule/i)).toBeInTheDocument();
  });

  it('shows a lost supervisor relationship as denied and names the missing decision', async () => {
    post.mockRejectedValueOnce(apiError(403, 'RESEARCH.AUTHORITY.MISSING', { pendingDecision: 'supervisor relationship' }));
    const user = userEvent.setup();
    render(<ProgressCheckInForm projectId={PROJECT_ID} online />);
    await user.type(screen.getByLabelText(/progress summary/i), 'Update');
    await user.click(screen.getByRole('button', { name: /record check-in/i }));
    expect(await screen.findByText(/missing decision: supervisor relationship/i)).toBeInTheDocument();
  });

  it('turns submission off while offline and never queues', async () => {
    const user = userEvent.setup();
    render(<ProgressCheckInForm projectId={PROJECT_ID} online={false} />);
    await user.type(screen.getByLabelText(/progress summary/i), 'Update');
    expect(screen.getByRole('button', { name: /record check-in/i })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });
});
