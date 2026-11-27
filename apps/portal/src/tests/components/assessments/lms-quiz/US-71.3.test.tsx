/**
 * US-71.3 — Keep keys, rubrics and explanations out of learner reach (examiner key view).
 * Written, not run (owner order 2026-11-10).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, AxiosHeaders } from 'axios';

const get = vi.fn();
const put = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: (...a: unknown[]) => get(...a), put: (...a: unknown[]) => put(...a), post: vi.fn(), patch: vi.fn() } }));

import QuizExaminerKeyView from '@/pages/lms/QuizExaminerKeyView';
import { writeLmsQuizKey } from '@/lib/api/lms/lms-quiz.fetch';

function wrap() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/lms/quiz-keys?quiz=q1&question=k1']}>
        <QuizExaminerKeyView />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('US-71.3 examiner key view (portal)', () => {
  beforeEach(() => { get.mockReset(); put.mockReset(); });

  it('is marked confidential and hidden from print', () => {
    wrap();
    expect(screen.getByText('Confidential')).toBeInTheDocument();
    expect(document.querySelector('[data-confidential="true"]')).not.toBeNull();
    const css = Array.from(document.querySelectorAll('style')).map((s) => s.textContent).join('\n');
    expect(css).toMatch(/@media print/);
  });

  it('refuses to read until a purpose is chosen, then sends the purpose', async () => {
    get.mockResolvedValue({ data: { question_id: 'k1', version_no: 1, key_payload: { correct: true }, rubric_ref: null, purpose: 'MARKING' } });
    wrap();
    const readButton = screen.getByRole('button', { name: /Read key/ });
    expect(readButton).toBeDisabled();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /Purpose of this read/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'Marking' }));
    expect(readButton).toBeEnabled();
    fireEvent.click(readButton);
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    expect(get.mock.calls[0][0]).toBe('/lms/quizzes/q1/keys/k1');
    expect(get.mock.calls[0][1]).toMatchObject({ params: { purpose: 'MARKING' } });
    expect(await screen.findByText(/CONFIDENTIAL — question version 1/)).toBeInTheDocument();
    expect(window.localStorage.length).toBe(0);
  });

  it('shows a neutral denied state without existence leak', async () => {
    get.mockRejectedValue(new AxiosError('x', '403', undefined, undefined, { status: 403, statusText: '', headers: {}, config: { headers: new AxiosHeaders() }, data: { error: { code: 'KEY_ACCESS_DENIED' } } }));
    wrap();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /Purpose of this read/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'Moderation' }));
    fireEvent.click(screen.getByRole('button', { name: /Read key/ }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('This item is not available to you.');
    expect(alert).not.toHaveTextContent('KEY_ACCESS_DENIED');
  });

  it('never echoes a written key back', async () => {
    put.mockResolvedValue({ data: { question_id: 'k1', version_no: 2, written: true, key_payload: { leaked: 1 } } });
    const ack = await writeLmsQuizKey('11111111-1111-4111-8111-111111111111', 'q1', 'k1', { key_payload: { correct: true } });
    expect(ack).toEqual({ question_id: 'k1', version_no: 2, written: true });
    expect(put.mock.calls[0][2].headers['Idempotency-Key']).toBe(put.mock.calls[0][1].intent_id);

    wrap();
    const keyField = screen.getByLabelText(/Answer key/);
    fireEvent.change(keyField, { target: { value: '{"correct":true}' } });
    fireEvent.click(screen.getByRole('button', { name: /Save key/ }));
    expect(await screen.findByText(/Key recorded for question version 2/)).toBeInTheDocument();
    expect((keyField as HTMLTextAreaElement).value).toBe('');
    expect(screen.queryByText(/"correct"/)).toBeNull();
  });
});
