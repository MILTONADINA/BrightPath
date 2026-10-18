import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';

const reads = vi.hoisted(() => ({
  offeringsError: null as Error | null,
  venuesError: null as Error | null,
  refetchOfferings: vi.fn(),
  refetchVenues: vi.fn(),
}));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/hooks/useTertiaryExams', () => ({
  useCreateExamTimetableEntry: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useExamVenues: () => ({
    data: [],
    error: reads.venuesError,
    refetch: reads.refetchVenues,
  }),
}));

vi.mock('@/hooks/queries/useTertiaryTVET', () => ({
  useCourseOfferings: () => ({
    data: [],
    error: reads.offeringsError,
    refetch: reads.refetchOfferings,
  }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry?: () => void }) => (
    <div data-testid="errorstate">
      {title}
      <button type="button" onClick={retry}>Retry</button>
    </div>
  ),
}));

import ScheduleExamDialog from '@/components/exams/ScheduleExamDialog';

beforeEach(() => {
  reads.offeringsError = null;
  reads.venuesError = null;
  reads.refetchOfferings.mockReset();
  reads.refetchVenues.mockReset();
});

describe('ScheduleExamDialog', () => {
  it.each(['offeringsError', 'venuesError'] as const)(
    'renders a retryable dependency error when %s is set',
    async (read) => {
      reads[read] = new Error('offline');
      const { getByTestId, getByText, queryByText } = render(
        <ScheduleExamDialog examPeriodId="period-1" />
      );

      expect(getByTestId('errorstate')).toHaveTextContent('Exam scheduling data unavailable');
      expect(queryByText('Schedule Exam')).toBeNull();
      fireEvent.click(getByText('Retry'));
      expect(reads.refetchOfferings).toHaveBeenCalledTimes(1);
      expect(reads.refetchVenues).toHaveBeenCalledTimes(1);
    },
  );
});
