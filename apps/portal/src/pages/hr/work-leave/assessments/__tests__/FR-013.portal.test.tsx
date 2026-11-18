/**
 * FR-013 (BP-EMPLOYMENT-PERFORMANCE-001), portal: an assessment is recorded
 * under published, job-related criteria shown before and after recording;
 * the request carries no pay, promotion, discipline or employment field; the
 * assessor sees the server's conflict-check result.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';

const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: (...a: unknown[]) => post(...a), get: vi.fn() } }));

import AssessmentsPage from '../AssessmentsPage';
import { recordAssessment } from '@/lib/api/work-leave/assessments';

const ORG = '66666666-6666-4666-8666-666666666666';
const STAFF = '77777777-7777-4777-8777-777777777777';
const CRITERIA = '88888888-8888-4888-8888-888888888888';
const ASSESSMENT = '99999999-9999-4999-8999-999999999999';

const published = {
  id: CRITERIA, organization_id: ORG, version: 1, purpose: 'DEVELOPMENT', state: 'PUBLISHED',
  criteria: [{ code: 'LESSON_PLANNING', description: 'Plans lessons against the syllabus' }],
  permitted_sources: ['LESSON_OBSERVATION'],
};

const codeError = (code: string) => Object.assign(new Error(code), { response: { status: 409, data: { error: { code } } } });

async function publishAndFill() {
  render(<AssessmentsPage />);
  fireEvent.click(screen.getByRole('tab', { name: 'Assess' }));
  fireEvent.change(screen.getByLabelText(/School ID/), { target: { value: ORG } });
  fireEvent.change(screen.getByLabelText(/Criterion 1 code/), { target: { value: 'LESSON_PLANNING' } });
  fireEvent.change(screen.getByLabelText(/Criterion 1 description/), { target: { value: 'Plans lessons against the syllabus' } });
  fireEvent.change(screen.getByLabelText(/Permitted evidence kinds/), { target: { value: 'LESSON_OBSERVATION' } });
  post.mockResolvedValueOnce({ data: published });
  fireEvent.click(screen.getByRole('button', { name: 'Publish criteria' }));
  await screen.findByText(/Criteria version 1 for DEVELOPMENT is published/);
  fireEvent.change(screen.getByLabelText(/Staff ID of the person assessed/), { target: { value: STAFF } });
  fireEvent.change(screen.getByLabelText('Rating for LESSON_PLANNING'), { target: { value: 'Developing' } });
  fireEvent.change(screen.getByLabelText(/Reasons/), { target: { value: 'Observed two lessons.' } });
}

describe('FR-013 portal assessments are recorded under published criteria', () => {
  beforeEach(() => post.mockReset());

  it('publishes criteria with intent_id and Idempotency-Key, then shows them before recording', async () => {
    await publishAndFill();
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe('/staff/assessments/criteria');
    expect(body).toMatchObject({ organization_id: ORG, purpose: 'DEVELOPMENT', permitted_sources: ['LESSON_OBSERVATION'] });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    const before = screen.getByRole('region', { name: 'Criteria for this assessment' });
    expect(within(before).getByText('Plans lessons against the syllabus')).toBeInTheDocument();
  });

  it('records the assessment, shows the conflict check passed and the criteria with ratings after', async () => {
    await publishAndFill();
    post.mockResolvedValueOnce({ data: { assessment_id: ASSESSMENT, version: 1, corrects_version_id: null } });
    fireEvent.click(screen.getByRole('button', { name: 'Record assessment' }));
    const result = await screen.findByTestId('conflict-check-result');
    expect(result).toHaveAttribute('data-conflict', 'passed');
    const [path, body] = post.mock.calls[1];
    expect(path).toBe('/staff/assessments');
    expect(body).toMatchObject({ staff_id: STAFF, criteria_version_id: CRITERIA, purpose: 'DEVELOPMENT' });
    expect(body.ratings).toEqual([{ criterion_code: 'LESSON_PLANNING', rating: 'Developing' }]);
    const after = screen.getByRole('region', { name: 'Criteria and ratings recorded' });
    expect(within(after).getByTestId('rating-LESSON_PLANNING')).toHaveTextContent('Rated: Developing');
  });

  it('shows the conflict check as blocked when the server refuses a conflicted assessor', async () => {
    await publishAndFill();
    post.mockRejectedValueOnce(codeError('WORK_LEAVE.CONFLICT_OF_INTEREST'));
    fireEvent.click(screen.getByRole('button', { name: 'Record assessment' }));
    const result = await screen.findByTestId('conflict-check-result');
    expect(result).toHaveAttribute('data-conflict', 'blocked');
    expect(result).toHaveTextContent(/Another person is required/);
  });

  it('shows stale criteria by code, not by status', async () => {
    await publishAndFill();
    post.mockRejectedValueOnce(codeError('WORK_LEAVE.CRITERIA.STALE'));
    fireEvent.click(screen.getByRole('button', { name: 'Record assessment' }));
    expect(await screen.findByText(/not the current published version/)).toBeInTheDocument();
  });

  it('never sends a pay, promotion, discipline or termination field', async () => {
    post.mockResolvedValueOnce({ data: { assessment_id: ASSESSMENT, version: 1, corrects_version_id: null } });
    await recordAssessment(
      { staff_id: STAFF, purpose: 'DEVELOPMENT', criteria_version_id: CRITERIA, source_refs: [], ratings: [{ criterion_code: 'A', rating: 'x' }], reasons: 'r' },
      ASSESSMENT,
    );
    const keys = Object.keys(post.mock.calls[0][1]).join(' ');
    expect(keys).not.toMatch(/pay|salary|promotion|discipline|termination|compensation/i);
  });

  it('does not offer recording until criteria are shown on screen', () => {
    render(<AssessmentsPage />);
    fireEvent.click(screen.getByRole('tab', { name: 'Assess' }));
    expect(screen.getByTestId('record-needs-criteria')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Record assessment' })).not.toBeInTheDocument();
  });
});
