import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

type Limit = { canUse: boolean; limit: number | null; used: number; remaining: number | null; isUnlimited: boolean; percentUsed: number };

const plan = vi.hoisted(() => ({
  navigate: vi.fn(),
  limit: { canUse: true, limit: 100, used: 40, remaining: 60, isUnlimited: false, percentUsed: 40 } as Limit,
  useFeatureLimit: vi.fn(),
}));

vi.mock('react-router-dom', () => ({ useNavigate: () => plan.navigate }));
vi.mock('@/hooks/usePlanGating', () => ({
  useFeatureLimit: (key: string, usage: number) => {
    plan.useFeatureLimit(key, usage);
    return plan.limit;
  },
}));
vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value }: { value: number }) => <div role="progressbar" aria-valuenow={value} />,
}));
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) => <button type="button" onClick={onClick}>{children}</button>,
}));

import { UsageMeter } from '@/components/plan/UsageMeter';

describe('UsageMeter', () => {
  beforeEach(() => {
    plan.navigate.mockClear();
    plan.useFeatureLimit.mockClear();
    plan.limit = { canUse: true, limit: 100, used: 40, remaining: 60, isUnlimited: false, percentUsed: 40 };
  });

  it('asks the plan gate about the feature and current usage and shows used/limit, remaining and progress', () => {
    render(<UsageMeter featureKey="students" currentUsage={40} label="Students" />);
    expect(plan.useFeatureLimit).toHaveBeenCalledWith('students', 40);
    expect(screen.getByText('Students: 40 / 100')).toBeInTheDocument();
    expect(screen.getByText('60 remaining')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '40');
    expect(screen.queryByText('Limit reached')).toBeNull();
  });

  it('shows only the label (no meter) for an unlimited feature', () => {
    plan.limit = { ...plan.limit, isUnlimited: true };
    render(<UsageMeter featureKey="students" currentUsage={40} label="Unlimited students" />);
    expect(screen.getByText('Unlimited students')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('at the limit shows "Limit reached" with an Upgrade action that opens the subscription page', () => {
    plan.limit = { canUse: false, limit: 100, used: 100, remaining: 0, isUnlimited: false, percentUsed: 100 };
    render(<UsageMeter featureKey="students" currentUsage={100} />);
    expect(screen.getByText('Usage: 100 / 100')).toBeInTheDocument();
    expect(screen.getByText('Limit reached')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Upgrade' }));
    expect(plan.navigate).toHaveBeenCalledWith('/settings/subscription');
  });

  it('hides the upgrade prompt at the limit when showUpgrade is false', () => {
    plan.limit = { canUse: false, limit: 100, used: 100, remaining: 0, isUnlimited: false, percentUsed: 100 };
    render(<UsageMeter featureKey="students" currentUsage={100} showUpgrade={false} />);
    expect(screen.queryByText('Limit reached')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Upgrade' })).toBeNull();
  });
});
