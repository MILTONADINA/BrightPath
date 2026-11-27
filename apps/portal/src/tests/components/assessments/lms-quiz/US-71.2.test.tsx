/**
 * US-71.2 — Author typed questions with exact points (portal half).
 * Written, not run (owner order 2026-11-10).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';

const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: (...a: unknown[]) => post(...a), put: vi.fn(), patch: vi.fn(), get: vi.fn() } }));

import QuizQuestionEditor from '@/components/assessments/lms-quiz/QuizQuestionEditor';
import QuestionTypeFields from '@/components/assessments/lms-quiz/QuestionTypeFields';
import QuizPointsBar from '@/components/assessments/lms-quiz/QuizPointsBar';
import { buildPayload, emptyPayload } from '@/components/assessments/lms-quiz/question-payload';
import { compareDecimals, sumDecimals } from '@/components/assessments/lms-quiz/quiz-decimal';

function axiosError(status: number, body: unknown) {
  return new AxiosError('refused', String(status), undefined, undefined, {
    status, statusText: '', headers: {}, config: { headers: new AxiosHeaders() }, data: body,
  });
}

describe('US-71.2 typed questions with exact points (portal)', () => {
  beforeEach(() => { post.mockReset(); });

  it('builds only the keys each type permits', () => {
    const d = { ...emptyPayload(), maxLength: '200', template: 'Capital: {{cap}} and {{cap2}}' };
    expect(Object.keys(buildPayload('MULTIPLE_CHOICE', d)).sort()).toEqual(['allow_multiple', 'options']);
    expect(buildPayload('TRUE_FALSE', d)).toEqual({});
    expect(buildPayload('SHORT_ANSWER', d)).toEqual({ max_length: 200 });
    expect(buildPayload('ESSAY', d)).toEqual({ max_length: 200 });
    expect(Object.keys(buildPayload('MATCHING', d)).sort()).toEqual(['left', 'right']);
    expect(buildPayload('FILL_IN_THE_BLANK', d)).toEqual({ template: d.template, blanks: [{ id: 'cap' }, { id: 'cap2' }] });
  });

  it('shows only the selected type fields', () => {
    const { rerender } = render(<QuestionTypeFields type="TRUE_FALSE" draft={emptyPayload()} onChange={vi.fn()} />);
    expect(screen.queryByLabelText(/Option 1/)).toBeNull();
    expect(screen.queryByLabelText(/Maximum answer length/)).toBeNull();
    rerender(<QuestionTypeFields type="MULTIPLE_CHOICE" draft={emptyPayload()} onChange={vi.fn()} />);
    expect(screen.getByLabelText(/Option 1/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Template/)).toBeNull();
    rerender(<QuestionTypeFields type="FILL_IN_THE_BLANK" draft={emptyPayload()} onChange={vi.fn()} />);
    expect(screen.getByLabelText(/Template/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Option 1/)).toBeNull();
  });

  it('sums points exactly without floating point drift', () => {
    expect(sumDecimals(['0.1', '0.2'])).toBe('0.3');
    expect(compareDecimals(sumDecimals(['3.3333', '3.3333', '3.3334']) as string, '10')).toBe(0);
    expect(sumDecimals(['1e2'])).toBeNull();
  });

  it('states the reconciliation in words, not colour only', () => {
    render(<QuizPointsBar points={['2.5', '2.5']} maxScore="10" />);
    expect(screen.getByRole('status')).toHaveTextContent('Points: 5 of 10. Under');
  });

  it('requires a text alternative before saving and shows the failing path from QUESTION_SCHEMA_INVALID', async () => {
    render(<QuizQuestionEditor quizId="q1" onAdded={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/^Prompt/), { target: { value: 'Pick the organelle' } });
    fireEvent.change(screen.getByLabelText(/^Points/), { target: { value: '2.5' } });
    fireEvent.change(screen.getByLabelText(/Option 1/), { target: { value: 'Nucleus' } });
    fireEvent.change(screen.getByLabelText(/Option 2/), { target: { value: 'Wall' } });
    fireEvent.click(screen.getByRole('button', { name: /Add question/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('accessibility.text_alternative is empty');
    expect(post).not.toHaveBeenCalled();

    post.mockRejectedValue(axiosError(422, { error: { code: 'QUESTION_SCHEMA_INVALID', details: { path: 'payload.options[1].text', reason: 'DUPLICATE' } } }));
    fireEvent.change(screen.getByLabelText(/Accessible text alternative/), { target: { value: 'Choose one organelle' } });
    fireEvent.click(screen.getByRole('button', { name: /Add question/ }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [, body, config] = post.mock.calls[0];
    expect(body.points).toBe('2.5');
    expect(body.accessibility).toEqual({ text_alternative: 'Choose one organelle' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    const alert = await screen.findByText(/payload\.options\[1\]\.text/);
    expect(alert.closest('[role="alert"]')).not.toBeNull();
  });
});
