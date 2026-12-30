import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { learners } = vi.hoisted(() => ({ learners: vi.fn() }));
vi.mock('@/hooks/useParent/learners', () => ({ useMyLearners: () => learners() }));
vi.mock('@/lib/api/diet-limits', () => ({
  fetchDietLimits: vi.fn().mockResolvedValue({ items: [], total: 0, next_cursor: null }),
  declareDietLimit: vi.fn(),
  withdrawDietLimit: vi.fn(),
}));

import DietLimitsPage from '@/pages/parent/DietLimitsPage';

function show(learner: { learner_id: string; learner_name?: string }) {
  learners.mockReturnValue({ data: [learner], isLoading: false, isError: false, refetch: vi.fn() });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DietLimitsPage />
    </QueryClientProvider>,
  );
}

describe('diet limits child label (AS-BA-AC13)', () => {
  it('shows the child by name', () => {
    show({ learner_id: 'abcdef12-0000', learner_name: 'Proof One' });
    expect(screen.getByRole('combobox', { name: /Child/ })).toHaveTextContent('Proof One');
  });

  it('never falls back to an id', () => {
    show({ learner_id: 'abcdef12-0000' });
    const child = screen.getByRole('combobox', { name: /Child/ });
    expect(child).toHaveTextContent('Child 1');
    expect(child).not.toHaveTextContent('abcdef12');
  });
});
