import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import { HODDashboard } from '@/components/department-head/HODDashboard';

describe('HODDashboard', () => {
  // PG-90-2: there is no published source, so no figure may be shown.
  it('says department mean scores are not available and shows no figures', () => {
    render(<HODDashboard />);
    expect(screen.getByRole('alert')).toHaveTextContent('Department mean scores are not available');
    expect(screen.queryByText(/%|Outlier|Form 1A/)).toBeNull();
  });
});
