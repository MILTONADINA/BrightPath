import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReviewCueRow } from '@/lib/api/analytics';

/**
 * Feature 63 D4 portal anchor (FR-002, US-63.1): the advanced analytics
 * dashboard renders participation and review information without a quality
 * score, rank, percentile, sentiment or authoritative judgment. Learner A
 * (120 forum messages) and learner B (3) are shown only as review cues with
 * their reasons; no number derived from message volume ranks them.
 */

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { tenant_id: 't1' }, user: { id: 'u1' }, hasRole: () => false }),
}));

const engagement = vi.hoisted(() => ({
  // The backend engagement shape: labelled measures, participation absent (null).
  attendance: { score: 80, change: null, trend: null, description: 'Present in 8/10 attendance entries' },
  submissions: { score: 65, change: null, trend: null, description: '6 graded records (avg 65%)' },
  participation: { score: null, change: null, trend: null, description: 'Participation data is unavailable' },
}));

const cues = vi.hoisted(() => [
  {
    studentId: 'learner-a',
    name: 'Learner A',
    admissionNumber: 'ADM1',
    class: 'Grade 7 East',
    cue: {
      reasonCodes: ['LOW_ATTENDANCE_SIGNAL'],
      sources: ['attendance'],
      missingSources: [],
      limits: 'A prompt for human review, not a finding about the learner.',
      state: 'SUGGESTED',
    },
    // Stray legacy fields a stale server might still send; the page must not render them.
    riskScore: 88,
    riskLevel: 'high',
    quality: 0.97,
    rank: 1,
  },
  {
    studentId: 'learner-b',
    name: 'Learner B',
    admissionNumber: 'ADM2',
    class: 'Grade 7 East',
    cue: {
      reasonCodes: ['MISSING_FORUM_POSTS_SOURCE'],
      sources: ['submissions_on_time'],
      missingSources: ['forum_posts'],
      limits: 'Activity for this window is incomplete.',
      state: 'SUGGESTED',
    },
    percentile: 12,
    sentiment: 'negative',
  },
]);

vi.mock('@/hooks/useAdvancedAnalytics', () => ({
  useReviewCues: () => ({ data: cues as unknown as ReviewCueRow[], isLoading: false, error: null, refetch: vi.fn() }),
  useStudentEngagement: () => ({ data: engagement, isLoading: false, error: null, refetch: vi.fn() }),
  useClassComparison: () => ({ data: [], isLoading: false, error: null, refetch: vi.fn() }),
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TabsContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TabsList: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TabsTrigger: ({ children }: { children: React.ReactNode }) => <button type="button">{children}</button>,
}));

import AdvancedAnalyticsDashboard from '@/pages/analytics/AdvancedAnalyticsDashboard';

const JUDGMENT = /quality|\brank|percentile|sentiment|at[- ]risk|risk score|risk level|high risk|top performer|leaderboard/i;

describe('AdvancedAnalyticsDashboard', () => {
  it('BP-BLUEPRINT-0669-AC-001: Participation indicators never become a quality judgment', () => {
    const { container } = render(<AdvancedAnalyticsDashboard />);
    const text = container.textContent ?? '';

    // No quality score, rank, percentile, sentiment or at-risk judgment is rendered.
    expect(text).not.toMatch(JUDGMENT);
    // Stray legacy values never reach the screen.
    expect(text).not.toContain('88');
    expect(text).not.toContain('0.97');
    expect(text).not.toContain('negative');
    expect(text).not.toMatch(/\bhigh\b/i);

    // Learners appear only as cues that need a person's review, with their reasons.
    expect(screen.getAllByText('Suggested - needs review')).toHaveLength(2);
    expect(screen.getByText(/they are not findings/)).toBeTruthy();
    expect(screen.getByText(/Recorded attendance is below the usual range/)).toBeTruthy();
    expect(screen.getByText('Learner A')).toBeTruthy();
    expect(screen.getByText('Learner B')).toBeTruthy();

    // The cue list keeps the server order: nothing is ordered by message volume or a score.
    const names = screen.getAllByText(/^Learner [AB]$/).map((node) => node.textContent);
    expect(names).toEqual(['Learner A', 'Learner B']);

    // Participation has no defensible score, so no participation percentage is shown.
    expect(text).not.toMatch(/participation[^.]*\d+%/i);
  });
});
