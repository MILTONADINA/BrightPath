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

vi.mock('@/components/onboarding/PlanSelectionStep', () => ({
  PlanSelectionStep: ({ onNext, onBack }: { onNext: (id: string, custom?: boolean) => Promise<void>; onBack?: () => void }) => (
    <>
      <button onClick={() => void onNext('paid-plan', false)}>choose paid</button>
      <button onClick={() => void onNext('custom', true)}>choose custom</button>
      {onBack && <button onClick={onBack}>go back</button>}
    </>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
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

describe('PlanStepAdapter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getActivePlans).mockResolvedValue([starter]);
    vi.mocked(subscribeCurrentTenantToPlan).mockResolvedValue({ status: 'trial' } as never);
  });

  it('advances only after the selected plan has been persisted', async () => {
    let finishPersistence!: () => void;
    vi.mocked(subscribeCurrentTenantToPlan).mockReturnValueOnce(
      new Promise((resolve) => {
        finishPersistence = () => resolve({ status: 'trial' } as never);
      }),
    );
    const onNext = vi.fn();
    render(<PlanStepAdapter {...props(onNext)} />);

    fireEvent.click(screen.getByText('choose paid'));

    expect(subscribeCurrentTenantToPlan).toHaveBeenCalledWith('paid-plan', true);
    expect(onNext).not.toHaveBeenCalled();
    finishPersistence();
    await waitFor(() => expect(onNext).toHaveBeenCalledTimes(1));
  });

  it('uses the canonical free Starter before recording a skip', async () => {
    const onSkip = vi.fn();
    render(<PlanStepAdapter {...props(vi.fn(), onSkip)} />);

    fireEvent.click(screen.getByText('Use Free Starter'));

    await waitFor(() => {
      expect(getActivePlans).toHaveBeenCalledTimes(1);
      expect(subscribeCurrentTenantToPlan).toHaveBeenCalledWith('starter-plan', true);
      expect(onSkip).toHaveBeenCalledWith('Using the free Starter plan');
    });
  });

  it('routes custom requirements to Contact Sales without creating a subscription', async () => {
    const onNext = vi.fn();
    render(<PlanStepAdapter {...props(onNext)} />);

    fireEvent.click(screen.getByText('choose custom'));

    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/contact'));
    expect(subscribeCurrentTenantToPlan).not.toHaveBeenCalled();
    expect(onNext).not.toHaveBeenCalled();
  });

  it('passes a real back action through and hides it when none exists', () => {
    const onBack = vi.fn();
    const first = render(<PlanStepAdapter {...props()} onBack={onBack} />);
    fireEvent.click(screen.getByText('go back'));
    expect(onBack).toHaveBeenCalledTimes(1);
    first.unmount();

    render(<PlanStepAdapter {...props()} />);
    expect(screen.queryByText('go back')).toBeNull();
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
