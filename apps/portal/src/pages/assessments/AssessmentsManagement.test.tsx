/**
 * BPB-LMS-QUIZ-MODEL D4 joined journey (portal half): AssessmentsManagement and
 * its Quizzes tab, with the feature 71 API client (lms-quiz.fetch) mocked.
 * Anchors: features/feature-71-lms-quiz-model.md, Test Coverage Map
 * (BP-BLUEPRINT-0643-AC-001, BP-BLUEPRINT-0647-AC-001).
 * Written, not run (owner order 2026-11-10).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn() } }));
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn(async () => ({ data: { data: { items: [], next_cursor: null } } })),
    post: vi.fn(),
  },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => '11111111-1111-4111-8111-111111111111', user: { id: 'teacher-1' } }),
}));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' } }),
}));
vi.mock('@/lib/api/lms/lms-quiz.fetch', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/lms/lms-quiz.fetch')>()),
  createLmsQuiz: vi.fn(),
  updateLmsQuiz: vi.fn(),
  bindLmsQuizPolicy: vi.fn(),
  addLmsQuizQuestion: vi.fn(),
  reorderLmsQuizQuestions: vi.fn(),
  writeLmsQuizKey: vi.fn(),
  readLmsQuizKey: vi.fn(),
}));
vi.mock('@/lib/api/classes', () => ({ fetchClasses: vi.fn(async () => [{ id: 'class-7a', name: '7A' }]) }));
vi.mock('@/lib/api/subjects', () => ({ fetchSubjects: vi.fn(async () => [{ id: 'subject-x', name: 'Mathematics' }]) }));
vi.mock('@/lib/api/course-offering-api', () => ({ fetchCourseOfferingPage: vi.fn(async () => ({ data: [] })) }));
// The other tabs and header widgets load their own data; they are not part of this journey.
vi.mock('@/components/assessments/AssessmentsTable', () => ({ AssessmentsTable: () => null }));
vi.mock('@/components/assessments/GradesTable', () => ({ default: () => null }));
vi.mock('@/components/assessments/CreateAssessmentDialog', () => ({ default: () => null }));
vi.mock('@/components/assessments/AssessmentStats', () => ({ default: () => null }));

import AssessmentsManagement from './AssessmentsManagement';
import {
  addLmsQuizQuestion,
  bindLmsQuizPolicy,
  createLmsQuiz,
  reorderLmsQuizQuestions,
  type LmsQuiz,
  type LmsQuizQuestion,
} from '@/lib/api/lms/lms-quiz.fetch';

const quiz: LmsQuiz = {
  id: 'quiz-1', title: 'Quiz 1', assessment_category_version: 'category/v1', class_id: 'class-7a', subject_id: 'subject-x',
  offering_id: null, status: 'DRAFT', row_version: 1, created_at: '', updated_at: '',
};
const question = (id: string, position: number, points: string): LmsQuizQuestion => ({
  id, quiz_id: 'quiz-1', question_type: 'TRUE_FALSE', version_no: 1, position, prompt: `Prompt ${id}`,
  points, payload: {}, accessibility: { text_alternative: `Alt ${id}` }, created_at: '',
});

async function choose(label: RegExp, option: string) {
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: label }));
  fireEvent.click(await screen.findByRole('option', { name: option }));
}

/** Render the page, open the Quizzes tab and create a draft on 7A + Mathematics. */
async function openDraft() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/assessments?tab=quizzes']}>
        <AssessmentsManagement />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findByRole('tab', { name: /Quizzes/ });
  fireEvent.change(await screen.findByLabelText(/^Title/), { target: { value: 'Quiz 1' } });
  fireEvent.change(screen.getByLabelText(/^Assessment category version/), { target: { value: 'category/v1' } });
  await choose(/^Class/, '7A');
  await choose(/^Subject/, 'Mathematics');
  fireEvent.click(screen.getByRole('button', { name: 'Create draft quiz' }));
  await screen.findByText(/Editing: Quiz 1/);
  expect(createLmsQuiz).toHaveBeenCalledWith(expect.any(String), {
    title: 'Quiz 1', assessment_category_version: 'category/v1', class_id: 'class-7a', subject_id: 'subject-x',
  });
}

async function addTrueFalse(prompt: string, points: string, calls: number) {
  await choose(/^Question type/, 'True / false');
  fireEvent.change(screen.getByLabelText(/^Prompt/), { target: { value: prompt } });
  fireEvent.change(screen.getByLabelText(/^Points \(exact decimal\)/), { target: { value: points } });
  fireEvent.change(screen.getByLabelText(/^Accessible text alternative/), { target: { value: `Alt ${prompt}` } });
  fireEvent.click(screen.getByRole('button', { name: 'Add question' }));
  await waitFor(() => expect(addLmsQuizQuestion).toHaveBeenCalledTimes(calls));
}

const POLICY_TEXT: Array<[RegExp, string]> = [
  [/^Maximum score/, '10'],
  [/^Score unit/, 'points'],
  [/^Score precision/, '2'],
  [/^Scoring policy reference/, 'scoring/v1'],
  [/^Publication policy reference/, 'publication/v1'],
  [/^Timing policy reference/, 'timing/v1'],
  [/^Accommodation policy reference/, 'accommodation/v1'],
  [/^Duration/, '600'],
  [/^Opens at/, '2026-11-12T08:00:00+03:00'],
  [/^Closes at/, '2026-11-12T10:00:00+03:00'],
  [/^Time zone/, 'Africa/Nairobi'],
  [/^Calendar version/, 'gregorian/2026'],
  [/^Attempt policy reference/, 'attempts/v1'],
  [/^Attempts allowed/, '2'],
  [/^Delivery policy reference/, 'delivery/v1'],
  [/^Integrity policy reference/, 'integrity/v1'],
];

const blockers = () => within(screen.getByRole('region', { name: 'Publish' })).getAllByRole('listitem').map((li) => li.textContent);

describe('BPB-LMS-QUIZ-MODEL D4 joined journey', () => {
  beforeEach(() => {
    vi.mocked(createLmsQuiz).mockReset().mockResolvedValue(quiz);
    vi.mocked(addLmsQuizQuestion).mockReset();
    vi.mocked(bindLmsQuizPolicy).mockReset();
    vi.mocked(reorderLmsQuizQuestions).mockReset();
  });

  it('BP-BLUEPRINT-0643-AC-001: Omit scoring, publication, timing or attempt rules from a quiz', async () => {
    // Given a quiz draft with questions but no scoring, timing or attempt policy.
    vi.mocked(addLmsQuizQuestion).mockResolvedValueOnce(question('q1', 1, '10'));
    await openDraft();
    await addTrueFalse('Is Nairobi in Kenya?', '10', 1);
    // When I request publication, it is refused, listing each missing input.
    expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
    expect(blockers()).toContain('No policy version is bound.');
    fireEvent.click(screen.getByRole('button', { name: 'Bind policy version' }));
    expect(await screen.findByText(/field\(s\) need attention before the policy can be bound/)).toBeInTheDocument();
    for (const label of [/^Scoring policy reference/, /^Publication policy reference/, /^Timing policy reference/, /^Attempt policy reference/, /^Duration/]) {
      expect(screen.getByLabelText(label)).toHaveAttribute('aria-invalid', 'true');
    }
    expect(bindLmsQuizPolicy).not.toHaveBeenCalled();
    // And a missing duration or an example threshold is not accepted as a substitute.
    for (const [label, value] of POLICY_TEXT) fireEvent.change(screen.getByLabelText(label), { target: { value } });
    await choose(/^Explanation disclosure/, 'NEVER');
    fireEvent.change(screen.getByLabelText(/^Duration/), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText(/^Attempts allowed/), { target: { value: 'e.g. 3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Bind policy version' }));
    expect(screen.getByLabelText(/^Duration/)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Whole number 1-100')).toBeInTheDocument();
    expect(bindLmsQuizPolicy).not.toHaveBeenCalled();
    // And proctoring is never a Boolean: only a separately reviewed reference exists.
    expect(screen.queryByRole('checkbox', { name: /proctor/i })).toBeNull();
    expect(screen.queryByRole('switch', { name: /proctor/i })).toBeNull();
    expect(screen.getByLabelText(/^Proctoring review reference \(separately reviewed\)/)).not.toBeRequired();
    // And with every policy bound and a reconciled total, only the release gate remains.
    vi.mocked(bindLmsQuizPolicy).mockResolvedValueOnce({
      id: 'policy-1', quiz_id: 'quiz-1', version_no: 1, max_score: '10', opens_at: '', closes_at: '', created_at: '',
    });
    fireEvent.change(screen.getByLabelText(/^Duration/), { target: { value: '600' } });
    fireEvent.change(screen.getByLabelText(/^Attempts allowed/), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Bind policy version' }));
    await screen.findByText(/Policy version 1 is bound/);
    const [, quizId, input] = vi.mocked(bindLmsQuizPolicy).mock.calls[0];
    expect(quizId).toBe('quiz-1');
    expect(input).toMatchObject({
      max_score: '10', score_precision: 2, duration_seconds: 600, attempts_allowed: 2, explanation_policy: 'NEVER',
      opens_inclusive: true, closes_inclusive: false, local_timezone: 'Africa/Nairobi', calendar_version: 'gregorian/2026',
    });
    expect(input).not.toHaveProperty('proctoring_review_ref');
    expect(blockers()).toEqual(['Publication is not enabled in this release (BPB-LMS-QUIZ-JOURNEY).']);
    // Publication itself belongs to BPB-LMS-QUIZ-JOURNEY: the control stays disabled.
    expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
  });

  it('BP-BLUEPRINT-0647-AC-001: Reorder questions after publishing a quiz version', async () => {
    // Given questions Q1, Q2, Q3 in order.
    vi.mocked(addLmsQuizQuestion)
      .mockResolvedValueOnce(question('q1', 1, '3'))
      .mockResolvedValueOnce(question('q2', 2, '3'))
      .mockResolvedValueOnce(question('q3', 3, '4'));
    await openDraft();
    await addTrueFalse('Q1', '3', 1);
    await addTrueFalse('Q2', '3', 2);
    await addTrueFalse('Q3', '4', 3);
    const order = () => within(screen.getByRole('list', { name: 'Questions in order' })).getAllByRole('listitem')
      .map((li) => li.textContent?.match(/Prompt q\d/)?.[0]);
    expect(order()).toEqual(['Prompt q1', 'Prompt q2', 'Prompt q3']);
    expect(screen.getByText(/Reordering after publication creates a new version; attempts already started keep their order/))
      .toBeInTheDocument();
    // When a teacher reorders and the first response is lost, the retry reuses the same intent.
    vi.mocked(reorderLmsQuizQuestions)
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce({
        status: 'PUBLISHED',
        version: { id: 'v2', quiz_id: 'quiz-1', version_no: 2, question_order: [], created_at: '' },
      });
    fireEvent.click(screen.getByRole('button', { name: 'Move question 1 down' }));
    await waitFor(() => expect(reorderLmsQuizQuestions).toHaveBeenCalledTimes(1));
    expect(order()).toEqual(['Prompt q1', 'Prompt q2', 'Prompt q3']);
    fireEvent.click(await screen.findByRole('button', { name: 'Move question 1 down' }));
    await waitFor(() => expect(reorderLmsQuizQuestions).toHaveBeenCalledTimes(2));
    const [first, second] = vi.mocked(reorderLmsQuizQuestions).mock.calls;
    expect(first[2]).toEqual(['q2', 'q1', 'q3']);
    expect(second).toEqual(first);
    // Then the reorder creates V2 and the author is told existing attempts keep their order.
    expect(await screen.findByText(/New version 2 created; existing attempts keep their order/)).toBeInTheDocument();
    expect(order()).toEqual(['Prompt q2', 'Prompt q1', 'Prompt q3']);
  });
});
