import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockNavigate = vi.fn();
const mockToast = vi.fn();

vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (_key: string, fallback: string) => fallback }),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mockToast }),
}));

vi.mock('@/lib/entitlements/planService', () => ({
  getActivePlans: vi.fn(),
  subscribeCurrentTenantToPlan: vi.fn(),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: React.ButtonHTMLAttributes<HTMLButtonElement> & { sx?: unknown; variant?: string }) => (
    <button onClick={onClick} disabled={disabled}>{children}</button>
  ),
}));

import { PlanStepAdapter } from '@/components/onboarding/PlanStepAdapter';
import { resolveFreeStarterPlan } from '@/components/onboarding/plan-step-adapter.helper';
import {
  getActivePlans,
  subscribeCurrentTenantToPlan,
  type PlanCatalog,
} from '@/lib/entitlements/planService';

const starter: PlanCatalog = {
  id: 'starter-plan',
  name: 'starter',
  display_name: 'Starter',
  monthly_price_cents: 0,
  features: {},
  is_active: true,
  created_at: '2026-01-01',
  updated_at: '2026-01-01',
};

const props = (onNext = vi.fn(), onSkip = vi.fn()) => ({
  onNext,
  onSkip,
  correlationId: 'correlation-1',
  stepNumber: 4,
  totalSteps: 12,
});

describe('PlanStepAdapter (feature 93 US-93.2 / FR-003)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getActivePlans).mockResolvedValue([starter]);
  });

  it('renders no plan picker or subscribe control and never calls the prototype route', () => {
    render(<PlanStepAdapter {...props()} />);

    expect(screen.getByTestId('operator-activation-notice')).toBeTruthy();
    expect(screen.queryByText('Use Free Starter')).toBeNull();
    expect(screen.queryByTestId('select-plan')).toBeNull();
    expect(subscribeCurrentTenantToPlan).not.toHaveBeenCalled();
    expect(getActivePlans).not.toHaveBeenCalled();
  });

  it('continues onboarding without creating a subscription', async () => {
    const onNext = vi.fn();
    render(<PlanStepAdapter {...props(onNext)} />);

    fireEvent.click(screen.getByText('Continue'));

    await waitFor(() => expect(onNext).toHaveBeenCalledTimes(1));
    expect(subscribeCurrentTenantToPlan).not.toHaveBeenCalled();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('passes a real back action through and hides it when none exists', () => {
    const onBack = vi.fn();
    const first = render(<PlanStepAdapter {...props()} onBack={onBack} />);
    fireEvent.click(screen.getByText('Back'));
    expect(onBack).toHaveBeenCalledTimes(1);
    first.unmount();

    render(<PlanStepAdapter {...props()} />);
    expect(screen.queryByText('Back')).toBeNull();
  });
});

describe('resolveFreeStarterPlan', () => {
  it('rejects an ambiguous or undocumented zero-cost fallback', () => {
    expect(() =>
      resolveFreeStarterPlan([
        starter,
        { ...starter, id: 'other-starter', display_name: 'starter' },
      ]),
    ).toThrow(/one active zero-cost Starter/i);
    expect(() =>
      resolveFreeStarterPlan([{ ...starter, name: 'community', display_name: 'Community' }]),
    ).toThrow(/one active zero-cost Starter/i);
  });
});
