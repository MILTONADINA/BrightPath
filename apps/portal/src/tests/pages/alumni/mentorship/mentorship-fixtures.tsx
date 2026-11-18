// Shared fixtures for the feature 45 mentorship screen tests (FR-005,
// FR-006, US-45.4). Not a test file itself.

import { render, screen, fireEvent, type RenderResult } from '@testing-library/react';
import type userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import MentorshipReviewQueue from '@/pages/alumni/mentorship/MentorshipReviewQueue';
import MentorshipRelationshipDetail from '@/pages/alumni/mentorship/MentorshipRelationshipDetail';

export const PROPOSAL_ID = '11111111-1111-4111-8111-111111111111';
export const REL_ID = '22222222-2222-4222-8222-222222222222';
export const MENTOR_USER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const MENTEE_USER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

export function proposalRow(overrides: Record<string, unknown> = {}) {
  return {
    id: PROPOSAL_ID,
    tenant_id: 't1',
    organization_id: 'o1',
    request_id: '33333333-3333-4333-8333-333333333333',
    offer_id: '44444444-4444-4444-8444-444444444444',
    // A stray score must never reach the screen (explainable factors only).
    factors: { programme: 'MATCH', industry: 'NO_MATCH', availability: 'STATED', score: 0.93 },
    state: 'PENDING_REVIEW',
    version: 3,
    created_at: new Date(Date.now() - 3 * 86_400_000 - 60_000).toISOString(),
    ...overrides,
  };
}

export function relationshipRow(overrides: Record<string, unknown> = {}) {
  return {
    id: REL_ID,
    window_start: '2026-11-01T00:00:00.000Z',
    window_end: '2027-05-01T00:00:00.000Z',
    state: 'ACTIVE',
    version: 1,
    mentor_user_id: MENTOR_USER,
    mentee_user_id: MENTEE_USER,
    // Hypothetical leaked contact fields: the screen must never render them.
    email: 'mentor@example.test',
    phone: '+254700000000',
    ...overrides,
  };
}

export function httpError(status: number, code: string) {
  return { isAxiosError: true, response: { status, data: { error: { code, message: 'x' } } } };
}

/** An axios error with no response: the answer was lost. */
export function networkError() {
  return { isAxiosError: true, message: 'Network Error' };
}

export function renderQueue(): RenderResult {
  return render(
    <MemoryRouter initialEntries={['/alumni/mentorship/review']}>
      <Routes>
        <Route path="/alumni/mentorship/review" element={<MentorshipReviewQueue />} />
      </Routes>
    </MemoryRouter>,
  );
}

export function renderDetail(id: string = REL_ID, state?: unknown): RenderResult {
  return render(
    <MemoryRouter initialEntries={[{ pathname: `/alumni/mentorship/relationships/${id}`, state }]}>
      <Routes>
        <Route path="/alumni/mentorship/relationships/:id" element={<MentorshipRelationshipDetail />} />
      </Routes>
    </MemoryRouter>,
  );
}

type User = ReturnType<typeof userEvent.setup>;

export const PASSING = ['No conflict found', 'Suitable', 'Disclosure complete', 'Consent confirmed'];

/** Answers the checklist, decision, reason and window in the open dialog. */
export async function fillReview(
  user: User,
  opts: { checks?: string[]; decision?: 'Approve' | 'Reject'; reason?: string; windowEnd?: string } = {},
) {
  for (const label of opts.checks ?? PASSING) {
    await user.click(screen.getByRole('radio', { name: label }));
  }
  if (opts.decision) await user.click(screen.getByRole('radio', { name: opts.decision }));
  await user.type(screen.getByLabelText(/Reason for your decision/), opts.reason ?? 'All checks done');
  fireEvent.change(screen.getByLabelText(/Relationship window ends/), {
    target: { value: opts.windowEnd ?? '2099-06-30' },
  });
}
