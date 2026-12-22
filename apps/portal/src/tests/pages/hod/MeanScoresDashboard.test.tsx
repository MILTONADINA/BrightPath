import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const analytics = vi.hoisted(() => ({
  useMeanScores: vi.fn(() => ({ data: [], isLoading: false })),
  useAssessmentCoverage: vi.fn(() => ({ data: [], isLoading: false })),
  useComputeMeanScores: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
}));
vi.mock('@/hooks/useMeanScores', () => analytics);

import MeanScoresDashboard from '@/pages/hod/MeanScoresDashboard';

const mount = () => render(<MemoryRouter><MeanScoresDashboard /></MemoryRouter>);

describe('MeanScoresDashboard', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders the real page heading', () => {
    mount();
    expect(screen.getByRole('heading', { name: 'Mean Scores Dashboard', level: 1 })).toBeInTheDocument();
  });

  it('removes unusable parameter inputs rather than asking for arbitrary resource IDs', () => {
    mount();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('replaces fabricated metric summary cards with an explicit unavailable answer', () => {
    mount();
    expect(screen.getByRole('alert')).toHaveTextContent('Not available');
    expect(screen.queryByText('0.0%')).not.toBeInTheDocument();
    expect(screen.queryByText('Avg Mean')).not.toBeInTheDocument();
    expect(screen.queryByText('No mean scores')).not.toBeInTheDocument();
  });

  it('replaces the unavailable Recompute action with a way back to the department dashboard', () => {
    mount();
    expect(screen.queryByRole('button', { name: /Recompute/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to department dashboard' })).toHaveAttribute('href', '/hod/dashboard');
  });

  it('does not instantiate unavailable read or mutation hooks', () => {
    mount();
    expect(screen.getByRole('alert')).toHaveTextContent('No scores or coverage have been loaded.');
    expect(analytics.useMeanScores).not.toHaveBeenCalled();
    expect(analytics.useAssessmentCoverage).not.toHaveBeenCalled();
    expect(analytics.useComputeMeanScores).not.toHaveBeenCalled();
  });
});
