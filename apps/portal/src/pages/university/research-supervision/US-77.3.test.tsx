import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ResearchSupervisionPage from './ResearchSupervisionPage';
import { checkReviewForm, type ReviewFormState } from './review-form.helper';
import { PROJECT_ID, REVIEW_ID, apiError, renderWithQuery, version } from './research-supervision.test-utils';

// Row US-77.3 (BP-BLUEPRINT-0597-AC-001): a panel member approves, requires
// revision, rejects or refers a specific proposal version with minimum reasoned
// feedback; an unexplained refusal or feedback to an unauthorized audience is
// denied; correction and appeal keep the original outcome and imply no
// permission to collect data.

const { post, get } = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { post, get } }));
vi.mock('@/pages/academic/enrolment/useActingSchool', () => ({
  useActingSchool: () => ({ organizationId: 'school-1', personId: 'me', ownGrants: { isLoading: false } }),
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/lib/api/university/dashboards', () => ({ fetchDeptStaff: vi.fn().mockResolvedValue([]) }));

const PROJECT = { id: PROJECT_ID, title: 'Maternal health outreach', status: 'proposal', proposal_version: 1, programme_id: '44444444-4444-4444-8444-444444444444', relationship_role: 'supervisor', proposal_date: null, submission_date: null };

const BASE: ReviewFormState = { decision: 'reject', examinedVersion: 3, reasonsText: '', audiences: [], internalNotes: '', conflictIdsText: '' };

describe('US-77.3 reasoned proposal review', () => {
  beforeEach(() => {
    post.mockReset();
    get.mockReset();
    get.mockImplementation((url: string) => {
      if (url.endsWith('/acts/projects')) return Promise.resolve({ data: { items: [], next_cursor: null } });
      if (url === '/university/research/supervision/assigned') return Promise.resolve({ data: { items: [PROJECT], limit: 25, next_cursor: null } });
      if (url.endsWith('/proposal-versions')) return Promise.resolve({ data: { items: [version(1), version(2), version(3)], limit: 100, offset: 0 } });
      if (url.endsWith('/feedback')) return Promise.reject(apiError(403, 'RESEARCH.AUTHORITY.MISSING', { pendingDecision: 'feedback audience grant' }));
      return Promise.reject(apiError(404, 'RESOURCE.NOT_FOUND'));
    });
  });

  it('refuses an unexplained refusal in the form (reason required for every decision)', () => {
    const result = checkReviewForm(BASE);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.problems).toContain('Give at least one reason.');
    expect(checkReviewForm({ ...BASE, decision: 'approve' }).ok).toBe(false);
  });

  it('releases reasons to no audience unless ticked and never sends empty internal notes', () => {
    const result = checkReviewForm({ ...BASE, reasonsText: 'Consent process for minors is missing\n\n' });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.body.feedback_audiences).toEqual([]);
      expect(result.body.reasons).toEqual(['Consent process for minors is missing']);
      expect(result.body).not.toHaveProperty('internal_notes');
    }
  });

  it('rejects malformed declared-conflict ids before sending', () => {
    const result = checkReviewForm({ ...BASE, reasonsText: 'r', conflictIdsText: 'not-a-uuid' });
    expect(result.ok).toBe(false);
  });

  it('records a referral on the named current version, shows the appeal state and no collection permission', async () => {
    post.mockResolvedValueOnce({
      data: { id: REVIEW_ID, project_id: PROJECT_ID, examined_version: 3, decision: 'refer_for_ethics', appeal_state: 'open', feedback_audiences: ['registrar_scope'], created_at: '2026-11-12T10:00:00.000Z' },
    });
    const user = userEvent.setup();
    renderWithQuery(<ResearchSupervisionPage />);
    await user.click(await screen.findByRole('button', { name: /maternal health outreach/i }));
    await user.click(await screen.findByRole('tab', { name: /panel review/i }));
    await user.click(await screen.findByRole('radio', { name: /referred for ethics review/i }));
    await user.type(screen.getByLabelText(/reasons \(one per line\)/i), 'Involves minors; needs ethics board');
    await user.click(screen.getByRole('checkbox', { name: /registrar/i }));
    await user.click(screen.getByRole('button', { name: /record decision/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][1]).toMatchObject({ examined_version: 3, decision: 'refer_for_ethics', feedback_audiences: ['registrar_scope'] });
    expect(await screen.findByText(/decision: referred for ethics review/i)).toBeInTheDocument();
    expect(screen.getByText(/examined version 3/i)).toBeInTheDocument();
    expect(screen.getByText(/appeal open/i)).toBeInTheDocument();
    expect(screen.getByText(/does not give permission to collect data/i)).toBeInTheDocument();
  });

  it('shows feedback to an audience without a grant as denied with the missing decision', async () => {
    post.mockResolvedValueOnce({
      data: { id: REVIEW_ID, project_id: PROJECT_ID, examined_version: 3, decision: 'reject', appeal_state: 'open', feedback_audiences: ['supervisor_assigned'], created_at: '2026-11-12T10:00:00.000Z' },
    });
    const user = userEvent.setup();
    renderWithQuery(<ResearchSupervisionPage />);
    await user.click(await screen.findByRole('button', { name: /maternal health outreach/i }));
    await user.click(await screen.findByRole('tab', { name: /panel review/i }));
    await user.click(await screen.findByRole('radio', { name: /^rejected/i }));
    await user.type(screen.getByLabelText(/reasons \(one per line\)/i), 'Scope too broad');
    await user.click(screen.getByRole('button', { name: /record decision/i }));
    await user.click(await screen.findByRole('button', { name: /show released reasons/i }));
    expect(await screen.findByText(/missing decision: feedback audience grant/i)).toBeInTheDocument();
  });
});
