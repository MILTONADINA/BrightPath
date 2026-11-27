/**
 * FR-013: feedback is submitted under the exact participant grant, once, with
 * a retained version and receipt; a missing or withdrawn grant (422
 * ALUMNI.CONSENT.MISSING) is shown plainly. Staff cannot submit on a
 * participant's behalf.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { FeedbackSubmitForm, FeedbackTab, type FeedbackQuestion } from '@/pages/events/alumni-event-ops/FeedbackTab';
import {
  EVENT_ID,
  PARTICIPANT_ID,
  envelopeError,
  expectIdempotent,
  ok,
  postCall,
  renderInOps,
  setOnline,
} from './ops-harness';

const api = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

const QUESTIONS: FeedbackQuestion[] = [
  {
    questionRef: 'overall_rating',
    label: 'How was the event?',
    choices: [
      { choiceRef: 'good', label: 'Good' },
      { choiceRef: 'poor', label: 'Poor' },
    ],
  },
];

describe('FR-013 feedback only under the exact grant', () => {
  beforeEach(() => {
    api.post.mockReset();
    setOnline(true);
  });

  it('submits structured answers for the participant with intent and Idempotency-Key', async () => {
    api.post.mockResolvedValueOnce(
      ok({
        id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', event_id: EVENT_ID, version: 1,
        receipt_id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', audience: 'SCHOOL_STAFF',
        submitted_at: '2026-12-02T10:00:00.000Z',
      }),
    );
    renderInOps(<FeedbackSubmitForm participantId={PARTICIPANT_ID} questions={QUESTIONS} />, []);
    await userEvent.click(screen.getByLabelText('Good'));
    await userEvent.click(screen.getByRole('button', { name: 'Submit feedback' }));
    await screen.findByText(/Receipt dddddddd/);
    const call = postCall(api.post);
    expect(call.path).toBe(`/alumni/events/${EVENT_ID}/feedback`);
    expect(call.body).toMatchObject({
      participant_id: PARTICIPANT_ID,
      answers: [{ question_ref: 'overall_rating', choice_ref: 'good' }],
    });
    expectIdempotent(api.post);
    // Once: the form cannot be submitted again after the receipt.
    expect(screen.getByRole('button', { name: 'Submit feedback' })).toBeDisabled();
  });

  it('shows a missing or withdrawn grant plainly', async () => {
    api.post.mockRejectedValueOnce(envelopeError('ALUMNI.CONSENT.MISSING'));
    renderInOps(<FeedbackSubmitForm participantId={PARTICIPANT_ID} questions={QUESTIONS} />, []);
    await userEvent.click(screen.getByLabelText('Good'));
    await userEvent.click(screen.getByRole('button', { name: 'Submit feedback' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/consent or grant is missing or was withdrawn/);
  });

  it('requires every question before submitting', () => {
    renderInOps(<FeedbackSubmitForm participantId={PARTICIPANT_ID} questions={QUESTIONS} />, []);
    expect(screen.getByRole('button', { name: 'Submit feedback' })).toBeDisabled();
  });

  it('offers staff no way to submit feedback for a participant', () => {
    renderInOps(<FeedbackTab />, ['alumni.event.operate', 'alumni.event.attendance', 'alumni.event.media.publish']);
    expect(screen.queryByRole('button', { name: 'Submit feedback' })).not.toBeInTheDocument();
    expect(screen.getByText(/Staff cannot submit feedback/)).toBeInTheDocument();
  });

  it('states truthfully when no approved survey exists', () => {
    renderInOps(<FeedbackSubmitForm participantId={PARTICIPANT_ID} questions={[]} />, []);
    expect(screen.getByText(/No approved survey is available/)).toBeInTheDocument();
  });
});
