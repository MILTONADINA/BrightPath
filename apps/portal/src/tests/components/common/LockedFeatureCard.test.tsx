import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

vi.mock('@/components/settings/UpgradeRequestDialog', () => ({
  UpgradeRequestDialog: ({ open, onOpenChange, currentPlan }: { open: boolean; onOpenChange: (o: boolean) => void; currentPlan: string | null }) => (
    <div data-testid="upgrade-dialog" data-open={String(open)} data-current-plan={String(currentPlan)}>
      <button onClick={() => onOpenChange(false)}>close-dialog</button>
    </div>
  ),
}));

import { LockedFeatureCard } from '@/components/common/LockedFeatureCard';

describe('LockedFeatureCard', () => {
  it('shows the locked feature with the plan and feature it requires', () => {
    render(<LockedFeatureCard title="Advanced Analytics" description="Deep insights" requiredPlan="Pro" requiredFeature="Analytics" />);
    expect(screen.getByText('Advanced Analytics')).toBeInTheDocument();
    expect(screen.getByText('Locked')).toBeInTheDocument();
    expect(screen.getByText('Deep insights')).toBeInTheDocument();
    expect(screen.getByText('This requires:')).toBeInTheDocument();
    expect(screen.getByText('Pro Plan')).toBeInTheDocument();
    expect(screen.getByText('Analytics Feature')).toBeInTheDocument();
  });

  it('omits requirement lines that are not given', () => {
    render(<LockedFeatureCard title="Reports" description="d" />);
    expect(screen.queryByText(/ Plan$/)).toBeNull();
    expect(screen.queryByText(/ Feature$/)).toBeNull();
  });

  it('renders a custom icon in place of the default lock', () => {
    render(<LockedFeatureCard title="Reports" description="d" icon={<span data-testid="custom-icon" />} />);
    expect(screen.getByTestId('custom-icon')).toBeInTheDocument();
  });

  it('Request Upgrade opens the upgrade request dialog (with no current plan), which can close it again', () => {
    render(<LockedFeatureCard title="Reports" description="d" />);
    const dialog = screen.getByTestId('upgrade-dialog');
    expect(dialog).toHaveAttribute('data-open', 'false');
    expect(dialog).toHaveAttribute('data-current-plan', 'null');
    fireEvent.click(screen.getByRole('button', { name: /Request Upgrade/ }));
    expect(screen.getByTestId('upgrade-dialog')).toHaveAttribute('data-open', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'close-dialog' }));
    expect(screen.getByTestId('upgrade-dialog')).toHaveAttribute('data-open', 'false');
  });
});
