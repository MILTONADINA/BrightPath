import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ResultIssuancePanel, NOT_GRADUATION_NOTICE } from './ResultIssuancePanel';
import { PROJECT, backendRefusal } from './examination-test-support';

// FR-016 (BP-BLUEPRINT-0604-001): only the current authorized board issues an
// immutable research result with source-bound reasons.

const { post } = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post, get: vi.fn() } }));

function fillResult() {
  fireEvent.change(screen.getByLabelText(/^outcome/i), { target: { value: 'Approved' } });
  fireEvent.change(screen.getByLabelText(/^reason 1/i), { target: { value: 'Examiners recommended approval' } });
}

function issue() {
  fireEvent.click(screen.getByRole('button', { name: /issue result/i }));
  const issueButtons = screen.getAllByRole('button', { name: /issue result/i });
  fireEvent.click(issueButtons[issueButtons.length - 1]);
}

describe('FR-016 research result issuance', () => {
  beforeEach(() => {
    post.mockReset();
  });

  it('states up front that the result does not grant graduation', () => {
    render(<ResultIssuancePanel projectId={PROJECT} online />);
    expect(screen.getByText(NOT_GRADUATION_NOTICE)).toBeInTheDocument();
  });

  it('requires a source for every reason', () => {
    render(<ResultIssuancePanel projectId={PROJECT} online />);
    fillResult();
    expect(screen.getByRole('button', { name: /issue result/i })).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/source for reason 1/i), { target: { value: 'Board minute 2026-14' } });
    expect(screen.getByRole('button', { name: /issue result/i })).toBeEnabled();
  });

  it('posts the source-bound reasons with an intent and shows the immutable version', async () => {
    post.mockResolvedValueOnce({
      data: {
        id: 'r1',
        project_id: PROJECT,
        version: 1,
        outcome_label: 'Approved',
        reasons: [{ text: 'Examiners recommended approval', source_ref: 'Board minute 2026-14' }],
        award_projection: 'rule_not_configured',
        issued_by: 'u1',
        created_at: '2026-11-12T10:00:00Z',
      },
    });
    render(<ResultIssuancePanel projectId={PROJECT} online />);
    fillResult();
    fireEvent.change(screen.getByLabelText(/source for reason 1/i), { target: { value: 'Board minute 2026-14' } });
    issue();

    await waitFor(() => expect(screen.getByText(/result issued: version 1/i)).toBeInTheDocument());
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe(`/university/research/${PROJECT}/results`);
    expect(body).toMatchObject({
      outcome_label: 'Approved',
      reasons: [{ text: 'Examiners recommended approval', source_ref: 'Board minute 2026-14' }],
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(screen.getByText(/cannot be changed/i)).toBeInTheDocument();
  });

  it('handles OUTCOME_NOT_ISSUED without showing a result', async () => {
    post.mockRejectedValueOnce(backendRefusal(409, 'RESEARCH.OUTCOME.NOT_ISSUED'));
    render(<ResultIssuancePanel projectId={PROJECT} online />);
    fillResult();
    fireEvent.change(screen.getByLabelText(/source for reason 1/i), { target: { value: 'Board minute 2026-14' } });
    issue();
    await waitFor(() =>
      expect(screen.getAllByRole('alert').some((el) => /cannot be issued/i.test(el.textContent ?? ''))).toBe(true),
    );
    expect(screen.queryByText(/result issued/i)).not.toBeInTheDocument();
  });

  it('names the missing board authority', async () => {
    post.mockRejectedValueOnce(backendRefusal(403, 'RESEARCH.AUTHORITY.MISSING', { missingDecision: 'research.result.issue' }));
    render(<ResultIssuancePanel projectId={PROJECT} online />);
    fillResult();
    fireEvent.change(screen.getByLabelText(/source for reason 1/i), { target: { value: 'Board minute 2026-14' } });
    issue();
    await waitFor(() =>
      expect(screen.getAllByRole('alert').some((el) => /research\.result\.issue/.test(el.textContent ?? ''))).toBe(true),
    );
  });
});
