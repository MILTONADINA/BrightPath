import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockPost = vi.fn();

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (_key: string, fallback: string) => fallback }),
}));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn(), post: (...args: unknown[]) => mockPost(...args) },
}));

vi.mock('@/components/tenancy-lifecycle/TenantOffersPanel', () => ({
  TenantOffersPanel: ({ title }: { title?: string }) => <div data-testid="offers-panel">{title}</div>,
}));

import { PlanStepAdapter } from '@/components/onboarding/PlanStepAdapter';

const props = (onNext = vi.fn(), onSkip = vi.fn()) => ({
  onNext,
  onSkip,
  correlationId: 'correlation-1',
  stepNumber: 4,
  totalSteps: 12,
});

describe('PlanStepAdapter (feature 36 FR-009 / FR-012)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('explains operator activation (feature 93 US-93.2 / FR-003)', () => {
    render(<PlanStepAdapter {...props()} />);
    expect(screen.getByTestId('operator-activation-notice')).toBeTruthy();
    expect(screen.queryByText('Use Free Starter')).toBeNull();
    expect(screen.queryByTestId('select-plan')).toBeNull();
  });

  it('shows the read-only approved-offer panel', () => {
    render(<PlanStepAdapter {...props()} />);
    expect(screen.getByTestId('offers-panel')).toHaveTextContent('Your commercial offer');
  });

  it('continues without subscribing, picking a free plan or requesting a trial', () => {
    const onNext = vi.fn();
    render(<PlanStepAdapter {...props(onNext)} />);

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    expect(onNext).toHaveBeenCalledTimes(1);
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('offers no free Starter or trial shortcut', () => {
    render(<PlanStepAdapter {...props()} />);
    expect(screen.queryByText(/free starter/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /trial|free|subscribe/i })).toBeNull();
  });

  it('passes a real back action through and hides it when none exists', () => {
    const onBack = vi.fn();
    const first = render(<PlanStepAdapter {...props()} onBack={onBack} />);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(onBack).toHaveBeenCalledTimes(1);
    first.unmount();

    render(<PlanStepAdapter {...props()} />);
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  });
});
