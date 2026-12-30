import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/components/finance/HouseholdManagement', () => ({
  HouseholdManagement: () => <section aria-label="Household management" />,
}));

import HouseholdsPage from '@/pages/HouseholdsPage';

describe('HouseholdsPage', () => {
  it('hosts exactly one household management panel inside the page container', () => {
    const { container } = render(<HouseholdsPage />);
    expect(screen.getAllByRole('region', { name: 'Household management' })).toHaveLength(1);
    expect(container.firstElementChild?.firstElementChild).toBe(screen.getByRole('region', { name: 'Household management' }));
  });
});
