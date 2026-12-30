import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ComponentProps } from 'react';

const analytics = vi.hoisted(() => ({
  useMeanScores: vi.fn(() => ({ data: [], isLoading: false })),
  useAssessmentCoverage: vi.fn(() => ({ data: [], isLoading: false })),
  useComputeMeanScores: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
}));
vi.mock('@/hooks/useMeanScores', () => analytics);
// The real PageHeader, wrapped so the page's use of it can be asserted.
vi.mock('@/components/shared/PageHeader', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/components/shared/PageHeader')>();
  return {
    PageHeader: (props: ComponentProps<typeof real.PageHeader>) => (
      <div data-testid="pageheader"><real.PageHeader {...props} /></div>
    ),
  };
});

import MeanScoresDashboard from '@/pages/hod/MeanScoresDashboard';

const mount = () => render(<MemoryRouter><MeanScoresDashboard /></MemoryRouter>);

describe('MeanScoresDashboard', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders page header', () => {
    mount();
    expect(screen.getByTestId('pageheader')).toBeTruthy();
  });

  it('renders the real page heading', () => {
    mount();
    expect(screen.getByRole('heading', { name: 'Mean Scores Dashboard', level: 1 })).toBeInTheDocument();
  });

  it('removes unusable parameter inputs rather than asking for arbitrary resource IDs', () => {
    mount();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  // PG-90-2: no promise of a later release and no disabled form.
  it('says mean scores are not available and offers no input or action', () => {
    mount();
    expect(screen.getByRole('alert')).toHaveTextContent('Mean scores are not available');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByText(/coming soon/i)).toBeNull();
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
