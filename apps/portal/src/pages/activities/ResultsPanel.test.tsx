import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { backendApi } from '@/lib/api/backendApi';
import ResultsPanel from '@/pages/activities/ResultsPanel';
import type { ActivityOperationId } from '@/pages/activities/activitiesApi';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));

const rows = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    participation_id: '22222222-2222-4222-8222-222222222222',
    current_version: 2,
    value: '12.4 s',
    source_ref: 'timing-sheet-3',
    recognition_state: null,
  },
  {
    id: '99999999-9999-4999-8999-999999999999',
    participation_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    current_version: 1,
    value: '13.1 s',
    source_ref: 'timing-sheet-3',
  },
];
const page = { data: { data: rows, has_more: false, next_cursor: null } };

function wrap(node: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

describe('US-03.4 results screen', () => {
  beforeEach(() => {
    vi.mocked(backendApi.get).mockReset();
    vi.mocked(backendApi.post).mockReset();
    vi.mocked(backendApi.get).mockResolvedValue(page as never);
  });

  it('US-03.4: every result is private by default with a text "Not published" chip and no rank, merit or conduct column', async () => {
    wrap(<ResultsPanel />);

    expect(await screen.findByText('12.4 s')).toBeTruthy();
    expect(screen.getAllByText('Not published')).toHaveLength(2);
    const headers = screen.getAllByRole('columnheader').map((cell) => cell.textContent ?? '');
    expect(headers.some((text) => /rank|merit|conduct|position|grade/i.test(text))).toBe(false);
    expect(screen.queryByRole('button', { name: /publish|correct|record result/i })).toBeNull();
  });

  it('US-03.4: a stale-source correction shows a blocking error and changes nothing', async () => {
    vi.mocked(backendApi.post).mockRejectedValue({
      response: { status: 409, data: { error: { code: 'ACTIVITY.RESULT.STALE_SOURCE' } } },
    });
    wrap(<ResultsPanel enabledOperations={new Set<ActivityOperationId>(['ACTIVITY_RESULT_CORRECT'])} />);

    fireEvent.click((await screen.findAllByRole('button', { name: 'Correct' }))[0]);
    fireEvent.change(screen.getByLabelText(/Corrected result/), { target: { value: '12.2 s' } });
    fireEvent.change(screen.getByLabelText(/Source of the correction/), { target: { value: 'video-review-1' } });
    fireEvent.change(screen.getByLabelText(/Reason for the correction/), { target: { value: 'Timing error' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save correction' }));

    expect(await screen.findByText('The result changed since you opened it')).toBeTruthy();
    expect(screen.getByText(/earlier results are kept/)).toBeTruthy();
    const [path, body, config] = vi.mocked(backendApi.post).mock.calls[0] as unknown as [
      string,
      { base_version: number; intent_id: string; reason: string },
      { headers: Record<string, string> },
    ];
    expect(path).toBe(`/activities/results/${rows[0].id}/corrections`);
    expect(body.base_version).toBe(2);
    expect(body.reason).toBe('Timing error');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(screen.getByRole('button', { name: 'Save correction' })).toHaveProperty('disabled', true);
  });

  it('US-03.4: a correction by an actor who is not the configured corrector is refused in plain language', async () => {
    vi.mocked(backendApi.post).mockRejectedValue({
      response: { status: 403, data: { error: { code: 'ACTIVITY.RESULT.CORRECTOR_REQUIRED' } } },
    });
    wrap(<ResultsPanel enabledOperations={new Set<ActivityOperationId>(['ACTIVITY_RESULT_CORRECT'])} />);

    fireEvent.click((await screen.findAllByRole('button', { name: 'Correct' }))[0]);
    fireEvent.change(screen.getByLabelText(/Source of the correction/), { target: { value: 'x' } });
    fireEvent.change(screen.getByLabelText(/Reason for the correction/), { target: { value: 'y' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save correction' }));

    await waitFor(() =>
      expect(screen.getByText(/Only the configured corrector for this activity can correct results/)).toBeTruthy(),
    );
  });
});

describe('US-03.5', () => {
  beforeEach(() => {
    vi.mocked(backendApi.get).mockReset();
    vi.mocked(backendApi.post).mockReset();
    vi.mocked(backendApi.get).mockResolvedValue(page as never);
  });

  it('US-03.5: no "Review recognition" action renders while the recognition publish operation is not enabled', async () => {
    const onReview = vi.fn();
    wrap(<ResultsPanel onReviewRecognition={onReview} />);

    expect(await screen.findByText('12.4 s')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /review recognition/i })).toBeNull();
    expect(screen.getAllByText('Not published')).toHaveLength(2);
    expect(onReview).not.toHaveBeenCalled();
  });

  it('US-03.5: with the operation enabled each result offers "Review recognition" for that result only, and no rank column appears', async () => {
    const onReview = vi.fn();
    wrap(
      <ResultsPanel
        enabledOperations={new Set<ActivityOperationId>(['ACTIVITY_RECOGNITION_PUBLISH'])}
        onReviewRecognition={onReview}
      />,
    );

    const actions = await screen.findAllByRole('button', { name: /review recognition/i });
    expect(actions).toHaveLength(2);
    fireEvent.click(actions[1]);
    expect(onReview).toHaveBeenCalledWith(rows[1].id, null);
    const headers = screen.getAllByRole('columnheader').map((cell) => cell.textContent ?? '');
    expect(headers.some((text) => /rank|merit|conduct|position|grade/i.test(text))).toBe(false);
    expect(screen.getAllByText('Not published')).toHaveLength(2);
    expect(backendApi.post).not.toHaveBeenCalled();
  });
});
