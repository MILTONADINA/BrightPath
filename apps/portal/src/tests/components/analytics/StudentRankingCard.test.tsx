import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';

import { StudentRankingCard } from '@/components/analytics/StudentRankingCard';

const mockRankings = [
  { id: '1', name: 'Alice Osei', rank: 1, score: 95.5, avatarUrl: '' },
  { id: '2', name: 'Bob Kamau', rank: 2, score: 90.2, avatarUrl: '' },
];

/**
 * FR-001 / US-01.1: ranking has no accepted operation, so the legacy card is
 * deny-by-default and renders nothing whatever data it receives.
 */
describe('StudentRankingCard (FR-001 deny-by-default)', () => {
  it('renders nothing for a populated ranking list', () => {
    const { container, queryByText } = render(
      <StudentRankingCard rankings={mockRankings as never} title="Top Performers" />,
    );
    expect(container.innerHTML).toBe('');
    expect(queryByText('Alice Osei')).toBeNull();
    expect(queryByText(/Position #/)).toBeNull();
  });

  it('renders nothing for an empty list', () => {
    const { container } = render(<StudentRankingCard rankings={[]} />);
    expect(container.innerHTML).toBe('');
  });
});
