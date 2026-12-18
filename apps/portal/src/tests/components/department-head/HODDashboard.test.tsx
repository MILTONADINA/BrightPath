import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  useMeanScores: vi.fn(),
}));

vi.mock('@/hooks/useMeanScores', () => ({ useMeanScores: mocks.useMeanScores }));

import { HODDashboard } from '@/components/department-head/HODDashboard';

describe('HODDashboard', () => {
  beforeEach(() => {
    mocks.useMeanScores.mockReset().mockReturnValue({ data: undefined, isLoading: true, error: null });
  });

  it('reads mean scores for the given department and term', () => {
    render(<HODDashboard departmentId="dept-7" termId="term-2" />);
    expect(mocks.useMeanScores).toHaveBeenCalledWith('dept-7', 'term-2');
  });

  it('shows only the loading text, and no figures, while mean scores load', () => {
    render(<HODDashboard departmentId="dept-7" termId="term-2" />);
    expect(screen.getByText('Loading...')).toBeInTheDocument();
    expect(screen.queryByText('Department Mean')).toBeNull();
  });
});
