/**
 * US-16.4 — Appeal and restore without erasing history (portal projection of
 * BP-EMPLOYMENT-APPEAL-AC-001 and BP-EMPLOYMENT-RESTORE-AC-001).
 * The reviewer records an outcome through a focus-managed dialog; a conflicted
 * reviewer (the deciding actor) sees a neutral "independent person must act"
 * message; an upheld appeal offers a restoration recorded as a new linked step.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiError, renderAt, setOnline } from './employmentTestUtils';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

import CaseWorkspacePage from '../CaseWorkspacePage';

function workspace(appeals: unknown) {
  return {
    case: { id: 'case-1', status: 'under_review' },
    subject_staff_id: 'staff-1',
    responses: [],
    investigations: [],
    findings: [],
    decisions: [],
    appeals,
    exits: [],
  };
}

async function openAppeals(appeals: unknown) {
  get.mockResolvedValue({ data: workspace(appeals) });
  const user = userEvent.setup();
  renderAt(<CaseWorkspacePage />, { path: '/employment/cases/:caseId', route: '/employment/cases/case-1' });
  await user.click(await screen.findByRole('tab', { name: 'Appeals' }));
  return user;
}

describe('US-16.4 appeals tab', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    setOnline(true);
  });

  it('shows the empty state and the history-preserving notice', async () => {
    await openAppeals([]);
    expect(screen.getByText(/no appeal has been made/i)).toBeInTheDocument();
    expect(screen.getByText(/access that was removed is not given back automatically/i)).toBeInTheDocument();
  });

  it('shows the denied state when appeals are not visible to the caller', async () => {
    await openAppeals(null);
    expect(screen.getByTestId('denied-state')).toHaveTextContent(/appeals are not available to you/i);
  });

  it('records an outcome with an intent id and Idempotency-Key', async () => {
    post.mockResolvedValue({ data: { id: 'appeal-1', outcome: 'dismissed' } });
    const user = await openAppeals([{ id: 'appeal-1', status: 'open' }]);
    await user.click(screen.getByRole('button', { name: /record outcome/i }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: /go back/i })).toHaveFocus();
    await user.click(within(dialog).getByRole('radio', { name: /do not uphold/i }));
    await user.click(within(dialog).getByRole('button', { name: /record outcome/i }));
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe('/staff/employment-appeals/appeal-1/resolution');
    expect(body).toEqual({ intent_id: expect.any(String), outcome: 'dismissed' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('tells a conflicted reviewer that an independent person must act', async () => {
    post.mockRejectedValue(apiError(403, 'APPEAL_REVIEWER_CONFLICT'));
    const user = await openAppeals([{ id: 'appeal-1', status: 'open' }]);
    await user.click(screen.getByRole('button', { name: /record outcome/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('radio', { name: /^uphold the appeal/i }));
    await user.click(within(dialog).getByRole('button', { name: /record outcome/i }));
    expect(await screen.findByText(/needs a person who is independent of the earlier decision/i)).toBeInTheDocument();
  });

  it('offers a restoration for an upheld appeal and records it as a new linked step', async () => {
    post.mockResolvedValue({ data: {} });
    const user = await openAppeals([{ id: 'appeal-2', outcome: 'upheld' }]);
    await user.click(screen.getByRole('button', { name: /record restoration/i }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(/nothing earlier is deleted/i);
    await user.click(within(dialog).getByRole('button', { name: /record restoration/i }));
    expect(post.mock.calls[0][0]).toBe('/staff/employment-appeals/appeal-2/restoration');
  });

  it('offers no restoration once one is recorded', async () => {
    await openAppeals([{ id: 'appeal-3', outcome: 'upheld', restoration_transition_id: 'trans-123456789' }]);
    expect(screen.queryByRole('button', { name: /record restoration/i })).not.toBeInTheDocument();
    expect(screen.getByText(/restoration recorded/i)).toBeInTheDocument();
  });
});
