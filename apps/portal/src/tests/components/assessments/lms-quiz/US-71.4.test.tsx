/**
 * US-71.4 — Fix order to the published version (portal half).
 * Written, not run (owner order 2026-11-10).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const put = vi.fn();
const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { put: (...a: unknown[]) => put(...a), post: (...a: unknown[]) => post(...a), patch: vi.fn(), get: vi.fn() } }));

import QuizQuestionOrderList from '@/components/assessments/lms-quiz/QuizQuestionOrderList';
import QuizPublishButton from '@/components/assessments/lms-quiz/QuizPublishButton';
import type { LmsQuizQuestion } from '@/lib/api/lms/lms-quiz.fetch';

const q = (id: string, position: number, alt = 'alt'): LmsQuizQuestion => ({
  id, quiz_id: 'quiz1', question_type: 'TRUE_FALSE', version_no: 1, position, prompt: `Prompt ${id}`,
  points: '5', payload: {}, accessibility: alt ? { text_alternative: alt } : {}, created_at: '',
});

describe('US-71.4 question order and version (portal)', () => {
  beforeEach(() => { put.mockReset(); post.mockReset(); });

  it('moves a question with keyboard-operable buttons and calls the reorder endpoint', async () => {
    put.mockResolvedValue({ data: { status: 'DRAFT', version: null } });
    const onReordered = vi.fn();
    render(<QuizQuestionOrderList quizId="quiz1" status="DRAFT" questions={[q('a', 1), q('b', 2)]} onReordered={onReordered} />);
    expect(screen.getByRole('button', { name: 'Move question 1 up' })).toBeDisabled();
    const down = screen.getByRole('button', { name: 'Move question 1 down' });
    down.focus();
    fireEvent.click(down);
    await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    const [path, body, config] = put.mock.calls[0];
    expect(path).toBe('/lms/quizzes/quiz1/questions/order');
    expect(body.question_ids).toEqual(['b', 'a']);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(onReordered).toHaveBeenCalledWith([expect.objectContaining({ id: 'b', position: 1 }), expect.objectContaining({ id: 'a', position: 2 })], null);
  });

  it('tells the author a reorder after publish creates a new version', async () => {
    put.mockResolvedValue({ data: { status: 'PUBLISHED', version: { id: 'v', quiz_id: 'quiz1', version_no: 3, question_order: [], created_at: '' } } });
    const onReordered = vi.fn();
    render(<QuizQuestionOrderList quizId="quiz1" status="PUBLISHED" questions={[q('a', 1), q('b', 2)]} onReordered={onReordered} />);
    expect(screen.getByText(/reordering creates a new version/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Move question 2 up' }));
    await waitFor(() => expect(onReordered).toHaveBeenCalledWith(expect.any(Array), 3));
    expect(await screen.findByText(/New version 3 created/)).toBeInTheDocument();
  });

  it('keeps Publish disabled with the failing reasons listed and sends no request', () => {
    render(
      <QuizPublishButton
        state={{ quiz: { id: 'quiz1', title: 'T', assessment_category_version: 'c', class_id: 'c1', subject_id: 's1', offering_id: null, status: 'DRAFT', row_version: 1, created_at: '', updated_at: '' }, policy: { id: 'p', quiz_id: 'quiz1', version_no: 1, max_score: '20', opens_at: '', closes_at: '', created_at: '' }, questions: [q('a', 1), q('b', 2, '')], lastVersionNo: null }}
      />,
    );
    const button = screen.getByRole('button', { name: 'Publish' });
    expect(button).toBeDisabled();
    expect(screen.getByText(/not enabled in this release/)).toBeInTheDocument();
    expect(screen.getByText(/total 10 does not equal the maximum score 20/)).toBeInTheDocument();
    expect(screen.getByText(/Question 2 has no accessible text alternative/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
  });
});
