import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { SupportCueQueuePage } from '@/lib/api/analytics';

/**
 * Feature 63 D4 portal anchor (FR-005, FR-006, FR-007, US-63.2). The former
 * AtRiskStudentsTab was replaced by SupportCuesTab: a learner whose activity
 * feed is missing the forum source appears as a SUGGESTED cue with its reason
 * codes, the sources used, the missing source and the limits statement, under
 * a banner that cues are not decisions. No at-risk label, score, level or
 * severity is shown, and nothing happens until a person reviews the cue.
 */

const queue = vi.hoisted(() => ({
  data: undefined as unknown,
  isLoading: false,
  isError: false,
  error: null as unknown,
  refetch: vi.fn(),
}));
const review = vi.hoisted(() => ({ mutate: vi.fn(), isPending: false, isError: false }));

vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-1' }),
}));
vi.mock('@/hooks/useSupportCues', () => ({
  useSupportCueQueue: () => queue,
  useReviewSupportCue: () => review,
}));

import { SupportCuesTab } from '@/pages/analytics/SupportCuesTab';

const incompleteActivity: SupportCueQueuePage = {
  rows: [
    {
      cueId: 'cue-forum-missing',
      state: 'SUGGESTED',
      reasonCodes: ['MISSING_FORUM_POSTS_SOURCE'],
      sources: ['submissions_on_time', 'materials_opened'],
      missingSources: ['forum_posts'],
      limits:
        'Activity for this window is incomplete: the listed sources were missing or stale. This is a prompt for human review, not a finding about the learner.',
    },
  ],
  nextCursor: null,
  totalOpen: 1,
};

describe('AtRiskStudentsTab', () => {
  it('BP-BLUEPRINT-0670-AC-001: Incomplete activity yields a reviewable cue, never an automatic at-risk state', () => {
    queue.data = incompleteActivity;
    const { container } = render(<SupportCuesTab />);
    const text = container.textContent ?? '';

    // The cue is SUGGESTED and needs a person's review.
    expect(screen.getByText('Suggested - needs review')).toBeTruthy();
    expect(screen.getByText('Support cues - need your review')).toBeTruthy();
    // Banner: cues are not decisions.
    expect(screen.getByText(/Cues are suggestions, not decisions/)).toBeTruthy();
    expect(screen.getByText(/Nothing happens to a learner until a person reviews it/)).toBeTruthy();
    // Reason codes, the sources used and the missing source.
    expect(screen.getByText(/MISSING_FORUM_POSTS_SOURCE/)).toBeTruthy();
    expect(text).toContain('Based on: submissions_on_time, materials_opened.');
    expect(text).toContain('Missing: forum_posts.');
    // The limits statement is displayed.
    expect(text).toContain('This is a prompt for human review, not a finding about the learner.');

    // No automatic at-risk state: no at-risk label, score, level or severity.
    expect(text).not.toMatch(/at[- ]?risk|risk score|risk level|high risk|critical|severity|confirmed/i);

    // Nothing was decided on render: a review happens only by an explicit action.
    expect(review.mutate).not.toHaveBeenCalled();
    for (const label of ['Confirm', 'Dismiss', 'Need more info']) {
      expect(screen.getByRole('button', { name: label })).toBeTruthy();
    }
  });
});
