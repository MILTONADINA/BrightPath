import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title, description }: { title: string; description: string }) => (
    <div data-testid="pageheader"><h1>{title}</h1><p>{description}</p></div>
  ),
}));

import MeanScoresDashboard from '@/pages/hod/MeanScoresDashboard';

describe('MeanScoresDashboard', () => {
  it('renders page header', () => {
    const { getByTestId } = render(<MeanScoresDashboard />);
    expect(getByTestId('pageheader')).toBeTruthy();
  });

  // PG-90-2: no promise of a later release and no disabled form.
  it('says mean scores are not available and offers no input or action', () => {
    const { getByRole, queryByRole, queryByText } = render(<MeanScoresDashboard />);
    expect(getByRole('alert')).toHaveTextContent('Mean scores are not available');
    expect(queryByRole('textbox')).toBeNull();
    expect(queryByRole('button')).toBeNull();
    expect(queryByText(/coming soon/i)).toBeNull();
  });
});
