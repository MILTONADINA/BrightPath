import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';

const navigate = vi.hoisted(() => vi.fn());
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => navigate };
});

import { LockedFeature } from '@/components/shared/LockedFeature';

const renderIt = (ui: ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

beforeEach(() => navigate.mockReset());

describe('LockedFeature', () => {
  it('names the locked feature, its description and the plan that unlocks it', () => {
    renderIt(<LockedFeature featureName="Advanced Analytics" description="Deep insight into results" requiredPlan="Premium" />);
    expect(screen.getByRole('heading', { name: 'Advanced Analytics' })).toBeInTheDocument();
    expect(screen.getByText('Deep insight into results')).toBeInTheDocument();
    expect(screen.getByText('Available on:')).toBeInTheDocument();
    expect(screen.getByText('Premium')).toBeInTheDocument();
  });

  it('omits the plan line when no required plan is given', () => {
    renderIt(<LockedFeature featureName="SMS" description="Bulk SMS" />);
    expect(screen.queryByText('Available on:')).toBeNull();
  });

  it('shows a custom icon in place of the default lock badge', () => {
    renderIt(<LockedFeature featureName="SMS" description="Bulk SMS" icon={<span data-testid="custom-icon" />} />);
    expect(screen.getByTestId('custom-icon')).toBeInTheDocument();
    // Only the title lock remains; the default header lock is replaced.
    expect(screen.getAllByTestId('LockIcon')).toHaveLength(1);
  });

  it('sends the user to settings to request an upgrade', () => {
    renderIt(<LockedFeature featureName="SMS" description="Bulk SMS" />);
    fireEvent.click(screen.getByRole('button', { name: /Request Upgrade/ }));
    expect(navigate).toHaveBeenCalledWith('/settings');
  });
});
