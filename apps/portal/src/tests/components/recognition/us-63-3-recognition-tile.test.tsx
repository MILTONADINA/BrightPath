import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { RecognitionAward } from '@/lib/api/recognition';

/**
 * US-63.3 (feature 63, Screen Requirements "Recognition", staff surface): a
 * badge tile with its text alternative and criterion description, a
 * "Corrected" text marker with a history link listing the retained versions,
 * no leaderboard, streak counter or public rank, reduced motion respected and
 * every state labelled in text. Learner/guardian recognition is P3 (LB-08).
 */
const mockGet = vi.hoisted(() => vi.fn());
const online = vi.hoisted(() => ({ value: true }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: mockGet } }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

import {
  RecognitionBadgeTile,
} from '@/components/recognition/RecognitionBadgeTile';
import { REDUCED_MOTION_SX } from '@/components/recognition/RecognitionBadgeTile.helpers';
import { RecognitionHistory } from '@/components/recognition/RecognitionHistory';
import { StudentRecognitionSection } from '@/components/recognition/StudentRecognitionSection';
import { recognitionVersionChain } from '@/lib/api/recognition';

const STUDENT = '50000000-0000-4000-8000-000000000001';

const award = (overrides: Partial<RecognitionAward> = {}): RecognitionAward => ({
  awardId: 'aw-1',
  definitionId: 'def-1',
  altText: 'Reading milestone badge: an open book',
  versionNo: 1,
  corrected: false,
  supersedesId: null,
  ...overrides,
});

function renderWithClient(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('US-63.3 recognition badge tile', () => {
  beforeEach(() => {
    mockGet.mockReset();
    online.value = true;
  });

  it('US-63.3 shows the badge with its text alternative and the criterion description', () => {
    render(<RecognitionBadgeTile award={award({ criterionDescription: 'Read 10 books this term' })} />);
    expect(screen.getByRole('img', { name: 'Reading milestone badge: an open book' })).toBeInTheDocument();
    expect(screen.getByText('Criterion: Read 10 books this term')).toBeInTheDocument();
    expect(screen.getByText('Original award')).toBeInTheDocument();
  });

  it('US-63.3 labels a missing criterion in text instead of inventing one', () => {
    render(<RecognitionBadgeTile award={award()} />);
    expect(screen.getByText('Criterion description not provided for this badge.')).toBeInTheDocument();
  });

  it('US-63.3 a corrected award shows a "Corrected" marker and a history link', () => {
    const onShowHistory = vi.fn();
    const corrected = award({ awardId: 'aw-2', versionNo: 2, corrected: true, supersedesId: 'aw-1' });
    render(<RecognitionBadgeTile award={corrected} onShowHistory={onShowHistory} />);
    expect(screen.getByText('Corrected')).toBeInTheDocument();
    expect(screen.getByText('Version 2')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'View correction history' }));
    expect(onShowHistory).toHaveBeenCalledWith(corrected);
  });

  it('US-63.3 the history lists every retained version, newest first, in text', () => {
    const original = award();
    const corrected = award({ awardId: 'aw-2', versionNo: 2, corrected: true, supersedesId: 'aw-1' });
    const versions = recognitionVersionChain(corrected, [corrected, original]);
    render(<RecognitionHistory versions={versions} onClose={vi.fn()} />);
    const list = screen.getByRole('list', { name: 'Award versions' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Version 2 (current)');
    expect(items[1]).toHaveTextContent('Version 1 (earlier, kept for the record)');
  });

  it('US-63.3 respects prefers-reduced-motion', () => {
    expect(REDUCED_MOTION_SX).toEqual({
      '@media (prefers-reduced-motion: reduce)': { transition: 'none', animation: 'none' },
    });
  });

  it('US-63.3 the staff section reads the audience route and shows no leaderboard, streak or rank', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        items: [award({ awardId: 'aw-2', versionNo: 2, corrected: true, supersedesId: 'aw-1' }), award()],
        limit: 25,
        hasMore: false,
        nextCursor: null,
      },
    });
    const { container } = renderWithClient(<StudentRecognitionSection studentId={STUDENT} />);
    const list = await screen.findByRole('list', { name: 'Recognition badges' });
    expect(mockGet).toHaveBeenCalledWith(`/recognition/students/${STUDENT}`, { params: { limit: 25 } });
    expect(within(list).getAllByRole('article')).toHaveLength(2);
    expect(container.textContent ?? '').not.toMatch(/leaderboard|streak|rank|#1|top \d/i);
  });

  it('US-63.3 shows the empty, denied and offline states in text', async () => {
    mockGet.mockResolvedValueOnce({ data: { items: [], limit: 25, hasMore: false, nextCursor: null } });
    const first = renderWithClient(<StudentRecognitionSection studentId={STUDENT} />);
    expect(await screen.findByText('No recognition recorded for this learner.')).toBeInTheDocument();
    first.unmount();

    mockGet.mockRejectedValueOnce({ response: { status: 403, data: { code: 'CAPABILITY.NOT_GRANTED' } } });
    const second = renderWithClient(<StudentRecognitionSection studentId={STUDENT} />);
    expect(await screen.findByText('Recognition for this learner is not available to you.')).toBeInTheDocument();
    second.unmount();

    online.value = false;
    mockGet.mockClear();
    renderWithClient(<StudentRecognitionSection studentId={STUDENT} />);
    expect(screen.getByText('Recognition is online-only. Reconnect to see it.')).toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalled();
  });
});
