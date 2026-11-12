/**
 * FR-014 (BP-EMPLOYMENT-PERFORMANCE-001), portal: the employee inspects the
 * permitted evidence, retains a response or accommodation request and
 * appeals an exact version; a concurrent correction is an explicit
 * reviewable conflict; replay-safe intents are sent on every mutation.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const post = vi.fn();
const get = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { post: (...a: unknown[]) => post(...a), get: (...a: unknown[]) => get(...a) },
}));

import AssessmentsPage from '../AssessmentsPage';
import AssessmentConflictResult from '../AssessmentConflictResult';

const ASSESSMENT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CRITERIA = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

const view = (appeals: unknown[] = []) => ({
  id: ASSESSMENT,
  staff_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  purpose: 'DEVELOPMENT',
  current_version: 2,
  versions: [
    { version: 2, criteria_version_id: CRITERIA, source_refs: [{ kind: 'LESSON_OBSERVATION', ref: 'obs-17', version: '3' }], ratings: [{ criterion_code: 'LESSON_PLANNING', rating: 'Developing' }], reasons: 'Two observed lessons.', corrects_version_id: 'v1', recorded_at: '2026-03-05T10:00:00Z' },
    { version: 1, criteria_version_id: CRITERIA, source_refs: [], ratings: [{ criterion_code: 'LESSON_PLANNING', rating: 'Emerging' }], reasons: 'First.', corrects_version_id: null, recorded_at: '2026-03-01T10:00:00Z' },
  ],
  responses: [],
  appeals,
});

async function openAsEmployee() {
  render(<AssessmentsPage />);
  fireEvent.change(screen.getByLabelText(/Assessment ID/), { target: { value: ASSESSMENT } });
  fireEvent.click(screen.getByRole('button', { name: 'Open assessment' }));
  await screen.findByText(/DEVELOPMENT assessment, version 2/);
}

describe('FR-014 portal employee inspection, response and appeal', () => {
  beforeEach(() => {
    post.mockReset();
    get.mockReset();
  });

  it('lists the permitted evidence and the linked version history', async () => {
    get.mockResolvedValue({ data: view() });
    await openAsEmployee();
    expect(get).toHaveBeenCalledWith(`/staff/assessments/${ASSESSMENT}`);
    expect(screen.getByText('LESSON_OBSERVATION: obs-17')).toBeInTheDocument();
    expect(screen.getByText('Source version 3')).toBeInTheDocument();
    expect(screen.getByText('Version 2 (current)')).toBeInTheDocument();
    expect(screen.getByText('Correction linked to the previous version')).toBeInTheDocument();
    expect(screen.getByText(/You can respond to this assessment and appeal it/)).toBeInTheDocument();
  });

  it('retains an accommodation request on the exact version with intent and Idempotency-Key', async () => {
    get.mockResolvedValue({ data: view() });
    await openAsEmployee();
    fireEvent.click(screen.getByLabelText('Accommodation request'));
    fireEvent.change(screen.getByLabelText(/Your accommodation request/), { target: { value: 'Need a quieter room.' } });
    post.mockResolvedValueOnce({ data: {} });
    fireEvent.click(screen.getByRole('button', { name: 'Save response' }));
    await screen.findByText('Your accommodation request is saved.');
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe(`/staff/assessments/${ASSESSMENT}/responses`);
    expect(body).toMatchObject({ version: 2, kind: 'ACCOMMODATION_REQUEST', body: 'Need a quieter room.' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
  });

  it('appeals the current version and then shows it as appealed', async () => {
    get.mockResolvedValueOnce({ data: view() }).mockResolvedValue({ data: view([{ version: 2, state: 'OPEN', created_at: '2026-03-06T10:00:00Z' }]) });
    await openAsEmployee();
    fireEvent.click(screen.getByRole('button', { name: 'Appeal this assessment' }));
    fireEvent.change(screen.getByLabelText(/Grounds for appeal/), { target: { value: 'Evidence was from a cover lesson.' } });
    post.mockResolvedValueOnce({ data: {} });
    fireEvent.click(screen.getByRole('button', { name: 'Submit appeal' }));
    await screen.findByRole('button', { name: 'Version 2 appealed' });
    expect(post.mock.calls[0][0]).toBe(`/staff/assessments/${ASSESSMENT}/appeals`);
    expect(post.mock.calls[0][1]).toMatchObject({ version: 2, grounds: 'Evidence was from a cover lesson.' });
  });

  it('shows a second appeal of the same version as already submitted (by code)', async () => {
    get.mockResolvedValue({ data: view() });
    await openAsEmployee();
    fireEvent.click(screen.getByRole('button', { name: 'Appeal this assessment' }));
    fireEvent.change(screen.getByLabelText(/Grounds for appeal/), { target: { value: 'Again.' } });
    post.mockRejectedValueOnce({ response: { status: 409, data: { error: { code: 'WORK_LEAVE.DECISION.EXISTS' } } } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit appeal' }));
    expect(await screen.findByText(/already been submitted for this version/)).toBeInTheDocument();
  });

  it('keeps the same intent when retrying after no response, so the response is not duplicated', async () => {
    get.mockResolvedValue({ data: view() });
    await openAsEmployee();
    fireEvent.change(screen.getByLabelText(/Your response/), { target: { value: 'I disagree.' } });
    post.mockRejectedValueOnce(new Error('Network Error'));
    fireEvent.click(screen.getByRole('button', { name: 'Save response' }));
    await screen.findByText(/No answer was received/);
    post.mockResolvedValueOnce({ data: {} });
    fireEvent.click(screen.getByRole('button', { name: 'Save response' }));
    await screen.findByText('Your response is saved.');
    expect(post.mock.calls[1][1].intent_id).toBe(post.mock.calls[0][1].intent_id);
  });

  it('presents a concurrent correction as a reviewable conflict with a review action', () => {
    const onReview = vi.fn();
    render(<AssessmentConflictResult error={{ kind: 'stale', code: 'WORK_LEAVE.VERSION.STALE' }} recorded={false} onReview={onReview} />);
    expect(screen.getByTestId('conflict-check-result')).toHaveAttribute('data-conflict', 'reviewable');
    fireEvent.click(screen.getByRole('button', { name: 'Review current version' }));
    expect(onReview).toHaveBeenCalledTimes(1);
  });
});
