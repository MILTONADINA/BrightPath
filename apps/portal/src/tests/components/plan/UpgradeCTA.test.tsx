import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { FeatureDefinition } from '@/lib/features/featureRegistry';
import type { PlanCode, PlanDefinition } from '@/lib/features/planMatrix';

const h = vi.hoisted(() => ({
  navigate: vi.fn(),
  feature: undefined as FeatureDefinition | undefined,
  plans: {} as Partial<Record<PlanCode, PlanDefinition>>,
  getFeature: vi.fn(),
  getPlan: vi.fn(),
}));

vi.mock('react-router-dom', () => ({ useNavigate: () => h.navigate }));

vi.mock('@/lib/features/featureRegistry', () => ({
  getFeature: (key: string) => {
    h.getFeature(key);
    return h.feature;
  },
}));

vi.mock('@/lib/features/planMatrix', () => ({
  getPlan: (code: PlanCode) => {
    h.getPlan(code);
    return h.plans[code];
  },
}));

import { UpgradeCTA } from '@/components/plan/UpgradeCTA';

const reportFeature: FeatureDefinition = {
  feature_id: 'advanced_reports',
  label: 'Advanced Reports',
  description: 'Build custom analytics reports',
  category: 'analytics',
  visibility: 'page',
  roles_allowed: ['admin'],
};

const plan = (code: PlanCode, name: string, features: string[]): PlanDefinition => ({
  code,
  name,
  type: 'standalone',
  features,
  limits: {},
});

describe('UpgradeCTA', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.feature = undefined;
    h.plans = {};
  });

  it('falls back to a generic "Premium Feature" card when the feature key is not registered', () => {
    render(<UpgradeCTA featureKey="unknown_feature" />);
    expect(h.getFeature).toHaveBeenCalledWith('unknown_feature');
    expect(screen.getByText('Premium Feature')).toBeInTheDocument();
    expect(screen.getByText('Upgrade your plan to access this feature')).toBeInTheDocument();
    expect(screen.getByText('Available on Higher tier plan and higher')).toBeInTheDocument();
  });

  it('names the feature and the first standalone plan that includes it', () => {
    h.feature = reportFeature;
    h.plans = {
      'standalone-free': plan('standalone-free', 'Free', []),
      'standalone-basic': plan('standalone-basic', 'Basic', []),
      'standalone-pro': plan('standalone-pro', 'Pro', ['advanced_reports']),
      'standalone-enterprise': plan('standalone-enterprise', 'Enterprise', ['advanced_reports']),
    };
    render(<UpgradeCTA featureKey="advanced_reports" />);
    expect(screen.getByText('Advanced Reports')).toBeInTheDocument();
    expect(screen.getByText('Build custom analytics reports')).toBeInTheDocument();
    expect(screen.getByText('Available on Pro plan and higher')).toBeInTheDocument();
    expect(h.getPlan).not.toHaveBeenCalledWith('standalone-enterprise');
  });

  it('says "a higher tier" when a registered feature is in no standalone plan', () => {
    h.feature = reportFeature;
    render(<UpgradeCTA featureKey="advanced_reports" />);
    expect(screen.getByText('Available on a higher tier plan and higher')).toBeInTheDocument();
  });

  it('Upgrade Now navigates to the subscription settings page', () => {
    render(<UpgradeCTA featureKey="unknown_feature" />);
    expect(h.navigate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Upgrade Now/ }));
    expect(h.navigate).toHaveBeenCalledWith('/settings/subscription');
  });

  it('compact mode shows the feature with its required plan and an Upgrade button', () => {
    h.feature = reportFeature;
    h.plans = { 'standalone-basic': plan('standalone-basic', 'Basic', ['advanced_reports']) };
    render(<UpgradeCTA featureKey="advanced_reports" compact />);
    expect(screen.getByText('Advanced Reports')).toBeInTheDocument();
    expect(screen.getByText('Requires Basic plan')).toBeInTheDocument();
    expect(screen.queryByText('Upgrade Now')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Upgrade' }));
    expect(h.navigate).toHaveBeenCalledWith('/settings/subscription');
  });
});
