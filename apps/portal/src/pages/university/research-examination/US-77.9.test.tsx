import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ResultIssuancePanel } from './ResultIssuancePanel';
import { awardProjectionText } from './ResultIssuancePanel.helpers';
import { PROJECT, networkLoss } from './examination-test-support';

// US-77.9 (BP-BLUEPRINT-0604-AC-001): research approval is not graduation. Only
// the research result is recorded; no award is shown as granted.

const { post } = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post, get: vi.fn() } }));

const result = (award_projection: string) => ({
  data: {
    id: 'r1',
    project_id: PROJECT,
    version: 2,
    outcome_label: 'Approved',
    reasons: [{ text: 'Approved by examiners', source_ref: 'Minute 7' }],
    award_projection,
    issued_by: 'u1',
    created_at: '2026-11-12T10:00:00Z',
  },
});

function issueApproved() {
  fireEvent.change(screen.getByLabelText(/^outcome/i), { target: { value: 'Approved' } });
  fireEvent.change(screen.getByLabelText(/^reason 1/i), { target: { value: 'Approved by examiners' } });
  fireEvent.change(screen.getByLabelText(/source for reason 1/i), { target: { value: 'Minute 7' } });
  fireEvent.click(screen.getByRole('button', { name: /issue result/i }));
  const issueButtons = screen.getAllByRole('button', { name: /issue result/i });
  fireEvent.click(issueButtons[issueButtons.length - 1]);
}

describe('US-77.9 research approval is not graduation', () => {
  beforeEach(() => {
    post.mockReset();
  });

  it('never describes any award projection as a granted award', () => {
    for (const value of ['rule_not_configured', 'rule_does_not_consume', 'prerequisites_incomplete', 'consumed_and_prerequisites_complete', 'unknown']) {
      expect(awardProjectionText(value)).not.toMatch(/(?<!no )award (was|is) granted/i);
    }
    expect(awardProjectionText('prerequisites_incomplete')).toMatch(/still incomplete/i);
  });

  it('records the approved result while prerequisites are incomplete and shows graduation not granted', async () => {
    post.mockResolvedValueOnce(result('prerequisites_incomplete'));
    render(<ResultIssuancePanel projectId={PROJECT} online />);
    issueApproved();
    await waitFor(() => expect(screen.getByText(/result issued: version 2/i)).toBeInTheDocument());
    expect(screen.getByText(/graduation not granted by this result/i)).toBeInTheDocument();
    expect(screen.getByText(/prerequisites are still incomplete/i)).toBeInTheDocument();
  });

  it('shows an unconfigured graduation rule as a pending award', async () => {
    post.mockResolvedValueOnce(result('rule_not_configured'));
    render(<ResultIssuancePanel projectId={PROJECT} online />);
    issueApproved();
    await waitFor(() => expect(screen.getByText(/the award stays pending/i)).toBeInTheDocument());
  });

  it('retries an unconfirmed issuance with the same intent so one result version remains', async () => {
    post.mockRejectedValueOnce(networkLoss()).mockResolvedValueOnce(result('rule_not_configured'));
    render(<ResultIssuancePanel projectId={PROJECT} online />);
    issueApproved();
    await waitFor(() =>
      expect(screen.getAllByRole('alert').some((el) => /could not confirm/i.test(el.textContent ?? ''))).toBe(true),
    );
    fireEvent.click(screen.getByRole('button', { name: /retry the same request/i }));
    await waitFor(() => expect(screen.getByText(/result issued/i)).toBeInTheDocument());
    expect(post.mock.calls[1][1]).toEqual(post.mock.calls[0][1]);
  });

  it('disables issuance offline', () => {
    render(<ResultIssuancePanel projectId={PROJECT} online={false} />);
    fireEvent.change(screen.getByLabelText(/^outcome/i), { target: { value: 'Approved' } });
    expect(screen.getByRole('button', { name: /issue result/i })).toBeDisabled();
  });
});
