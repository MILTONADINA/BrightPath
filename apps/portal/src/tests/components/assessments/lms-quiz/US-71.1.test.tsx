/**
 * US-71.1 — Define a quiz on one anchor with a versioned policy (portal half).
 * Written, not run (owner order 2026-11-10: tests run after the platform is coded).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, AxiosHeaders } from 'axios';

const post = vi.fn();
const put = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: (...a: unknown[]) => post(...a), put: (...a: unknown[]) => put(...a), patch: vi.fn(), get: vi.fn() } }));
vi.mock('@/lib/api/classes', () => ({ fetchClasses: vi.fn(async () => [{ id: 'c1', name: 'Form 2A' }]) }));
vi.mock('@/lib/api/subjects', () => ({ fetchSubjects: vi.fn(async () => [{ id: 's1', name: 'Biology' }]) }));
vi.mock('@/lib/api/course-offering-api', () => ({ fetchCourseOfferingPage: vi.fn(async () => ({ data: [{ id: 'off1', course_code: 'BIO101', course_name: 'Cells' }] })) }));

import QuizAuthoringPanel from '@/components/assessments/lms-quiz/QuizAuthoringPanel';
import { anchorBody, anchorComplete } from '@/components/assessments/lms-quiz/QuizAnchorChooser.helpers';
import { policyFormErrors, toPolicyInput, EMPTY_POLICY_FORM } from '@/components/assessments/lms-quiz/quiz-policy-form';

function wrap(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

function axiosError(status: number, body: unknown) {
  return new AxiosError('refused', String(status), undefined, undefined, {
    status, statusText: '', headers: {}, config: { headers: new AxiosHeaders() }, data: body,
  });
}

async function choose(label: RegExp, option: string) {
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: label }));
  fireEvent.click(await screen.findByRole('option', { name: option }));
}

async function fillCreateForm() {
  fireEvent.change(screen.getAllByLabelText(/^Title/)[0], { target: { value: 'Cells quiz' } });
  fireEvent.change(screen.getByLabelText(/Assessment category version/), { target: { value: 'cat-v1' } });
  await choose(/Class/, 'Form 2A');
  await choose(/Subject/, 'Biology');
}

describe('US-71.1 quiz anchor and policy (portal)', () => {
  beforeEach(() => { post.mockReset(); put.mockReset(); });

  it('shows the online-only notice and the empty state before any quiz exists', () => {
    wrap(<QuizAuthoringPanel />);
    expect(screen.getByText(/online-only/i)).toBeInTheDocument();
    expect(screen.getByText(/unsaved edits are\s+lost/i)).toBeInTheDocument();
    expect(screen.getByText('No quizzes yet.')).toBeInTheDocument();
  });

  it('builds exactly one anchor: an offering XOR a class plus a subject', () => {
    expect(anchorBody({ mode: 'OFFERING', offeringId: 'o', classId: 'c', subjectId: 's' })).toEqual({ offering_id: 'o' });
    expect(anchorBody({ mode: 'CLASS_SUBJECT', offeringId: 'o', classId: 'c', subjectId: 's' })).toEqual({ class_id: 'c', subject_id: 's' });
    expect(anchorComplete({ mode: 'CLASS_SUBJECT', offeringId: '', classId: 'c', subjectId: '' })).toBe(false);
  });

  it('creates a draft with an Idempotency-Key equal to the body intent_id and lists it in the session', async () => {
    post.mockResolvedValue({ data: { id: 'q1', title: 'Cells quiz', status: 'DRAFT', row_version: 1, assessment_category_version: 'cat-v1', class_id: 'c1', subject_id: 's1', offering_id: null, created_at: '', updated_at: '' } });
    wrap(<QuizAuthoringPanel />);
    await fillCreateForm();
    fireEvent.click(screen.getByRole('button', { name: /Create draft quiz/ }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe('/lms/quizzes');
    expect(body).toMatchObject({ class_id: 'c1', subject_id: 's1', title: 'Cells quiz' });
    expect(body).not.toHaveProperty('offering_id');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText('Cells quiz')).toBeInTheDocument();
  });

  it('surfaces QUIZ_ANCHOR_INVALID in a focused alert', async () => {
    post.mockRejectedValue(axiosError(400, { error: { code: 'QUIZ_ANCHOR_INVALID', details: { reason: 'CROSS_SCHOOL' } } }));
    wrap(<QuizAuthoringPanel />);
    await fillCreateForm();
    fireEvent.click(screen.getByRole('button', { name: /Create draft quiz/ }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('QUIZ_ANCHOR_INVALID');
    expect(alert).toHaveTextContent(/exactly one anchor/);
    await waitFor(() => expect(document.activeElement).toBe(alert));
  });

  it('flags every required policy field and keeps the maximum score an exact string', () => {
    const errors = policyFormErrors(EMPTY_POLICY_FORM);
    expect(errors.max_score).toBe('Required');
    expect(errors.integrity_policy_ref).toBe('Required');
    expect(errors.proctoring_review_ref).toBeUndefined();
    const input = toPolicyInput({ ...EMPTY_POLICY_FORM, max_score: '10.50', score_precision: '2', attempts_allowed: '1', duration_seconds: '600' });
    expect(input.max_score).toBe('10.50');
    expect(typeof input.max_score).toBe('string');
    expect(policyFormErrors({ ...EMPTY_POLICY_FORM, max_score: '1.234', score_precision: '2' }).max_score).toMatch(/precision/);
  });
});
