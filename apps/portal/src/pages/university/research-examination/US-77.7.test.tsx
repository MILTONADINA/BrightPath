import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { DecisionPanel } from './DecisionPanel';
import { DEFENCE, INTERVAL, PROJECT, backendRefusal, SCHOOL, actList, pick } from './examination-test-support';
import { renderWithQuery } from '../research-supervision/research-supervision.test-utils';

// US-77.7 (BP-BLUEPRINT-0602-AC-001): the decision uses the vocabulary version
// bound to the defence, an unapproved label is refused, and only the currently
// appointed examiner can issue a reasoned decision.

const { post, get } = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post, get } }));

const attended = {
  id: DEFENCE,
  project_id: PROJECT,
  defence_interval_id: INTERVAL,
  attendance: 'attended' as const,
  vocabulary_version: 'phd-2026.1',
  created_at: '2026-11-12T10:00:00Z',
};

function fillDecision(label = 'Pass with minor corrections') {
  fireEvent.change(screen.getByLabelText(/decision \(from the programme vocabulary\)/i), { target: { value: label } });
  fireEvent.change(screen.getByLabelText(/^reason 1/i), { target: { value: 'Original contribution demonstrated' } });
  fireEvent.click(screen.getByRole('button', { name: /issue decision/i }));
}

describe('US-77.7 decision vocabulary and examiner authority', () => {
  beforeEach(() => {
    post.mockReset();
    get.mockImplementation(async (url, config) => actList(url, config?.params));
  });

  it('shows the vocabulary version the backend bound to the defence, with no invented labels', () => {
    renderWithQuery(<DecisionPanel school={SCHOOL} projectId={PROJECT} online defence={attended} onIssued={vi.fn()} />);
    expect(screen.getByText('phd-2026.1')).toBeInTheDocument();
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
  });

  it('issues a reasoned decision with its intent and shows that a decision is not the result', async () => {
    post.mockResolvedValueOnce({
      data: { id: 'd1', project_id: PROJECT, defence_record_id: DEFENCE, label: 'Pass with minor corrections', vocabulary_version: 'phd-2026.1', created_at: '2026-11-12T10:00:00Z' },
    });
    renderWithQuery(<DecisionPanel school={SCHOOL} projectId={PROJECT} online defence={attended} onIssued={vi.fn()} />);
    fillDecision();
    await waitFor(() => expect(screen.getByText(/decision issued: pass with minor corrections/i)).toBeInTheDocument());
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe(`/university/research/${PROJECT}/decisions`);
    expect(body).toMatchObject({ defence_record_id: DEFENCE, label: 'Pass with minor corrections', reasons: ['Original contribution demonstrated'] });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(screen.getByText(/not the research result/i)).toBeInTheDocument();
  });

  it('refuses a label outside the bound vocabulary version', async () => {
    post.mockRejectedValueOnce(backendRefusal(409, 'RESEARCH.DECISION.LABEL_NOT_APPROVED'));
    renderWithQuery(<DecisionPanel school={SCHOOL} projectId={PROJECT} online defence={attended} onIssued={vi.fn()} />);
    fillDecision('Excellent');
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/not in the programme decision vocabulary/i));
  });

  it('names the missing decision when the caller is not the appointed examiner', async () => {
    post.mockRejectedValueOnce(backendRefusal(403, 'RESEARCH.AUTHORITY.MISSING', { missingDecision: 'appointed examiner' }));
    renderWithQuery(<DecisionPanel school={SCHOOL} projectId={PROJECT} online defence={attended} onIssued={vi.fn()} />);
    fillDecision();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/required decision: appointed examiner/i));
    expect(screen.queryByText(/decision issued/i)).not.toBeInTheDocument();
  });

  it('explains that scheduling or absence alone produces no decision', async () => {
    post.mockRejectedValueOnce(backendRefusal(409, 'RESEARCH.OUTCOME.NOT_ISSUED'));
    renderWithQuery(<DecisionPanel school={SCHOOL} projectId={PROJECT} online defence={null} onIssued={vi.fn()} />);
    await pick(/^defence record/i, /defence recorded/i);
    fillDecision();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/scheduling or absence alone/i));
  });

  it('disables issuing while offline', () => {
    renderWithQuery(<DecisionPanel school={SCHOOL} projectId={PROJECT} online={false} defence={attended} onIssued={vi.fn()} />);
    fillDecision();
    expect(post).not.toHaveBeenCalled();
  });
});
