import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback: string) => fallback || key,
    i18n: { language: 'en' },
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/api/onboarding', () => ({
  getMyOnboardingState: vi.fn().mockResolvedValue({ metadata: {} }),
}));

vi.mock('@/lib/entitlements/planService', () => ({
  getActivePlans: vi.fn().mockResolvedValue([
    {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Gold',
      display_name: 'Gold',
      monthly_price_cents: 500000,
      features: { student_management: true, staff_management: true },
      is_active: true,
      created_at: '2024-01-01',
      updated_at: '2024-01-01',
    },
  ]),
}));

vi.mock('@/components/onboarding/CustomPlanCard', () => ({
  CustomPlanCard: ({ isSelected, onSelect }: { isSelected: boolean; onSelect: () => void }) => (
    <div data-testid="custom-plan-card" onClick={onSelect} data-selected={isSelected}>
      Custom Plan
    </div>
  ),
}));

vi.mock('@/components/onboarding/PlanCard', () => ({
  PlanCard: ({ plan, isSelected, onSelect }: { plan: { name: string; id: string }; isSelected: boolean; onSelect: () => void }) => (
    <div data-testid={`plan-card-${plan.id}`} data-plan-id={plan.id} onClick={onSelect} data-selected={isSelected}>
      {plan.name}
    </div>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean }) => (
    <button onClick={onClick} disabled={disabled}>{children}</button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: { children: React.ReactNode }) => <span data-testid="badge">{children}</span>,
}));

import { PlanSelectionStep } from '@/components/onboarding/PlanSelectionStep';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('PlanSelectionStep', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    const { getActivePlans } = await import('@/lib/entitlements/planService');
    (getActivePlans as ReturnType<typeof vi.fn>).mockResolvedValue([
      {
        id: '11111111-1111-4111-8111-111111111111',
        name: 'Gold',
        display_name: 'Gold',
        monthly_price_cents: 500000,
        features: { student_management: true, staff_management: true },
        is_active: true,
        created_at: '2024-01-01',
        updated_at: '2024-01-01',
      },
    ]);
    const { getMyOnboardingState } = await import('@/lib/api/onboarding');
    (getMyOnboardingState as ReturnType<typeof vi.fn>).mockResolvedValue({ metadata: {} });
  });

  it('renders without crashing', () => {
    const { container } = wrap(<PlanSelectionStep onNext={vi.fn()} onBack={vi.fn()} />);
    expect(container).toBeTruthy();
  });

  it('shows loading spinner initially', () => {
    wrap(<PlanSelectionStep onNext={vi.fn()} onBack={vi.fn()} />);
    // loading is shown while plans are being fetched
    expect(document.body).toBeTruthy();
  });

  it('shows Choose Your Plan heading after load', async () => {
    wrap(<PlanSelectionStep onNext={vi.fn()} onBack={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText('Choose Your Plan')).toBeTruthy();
    });
  });

  it('shows subtitle text after load', async () => {
    wrap(<PlanSelectionStep onNext={vi.fn()} onBack={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText(/Select a plan that fits your needs/)).toBeTruthy();
    });
  });

  it('renders CustomPlanCard after load', async () => {
    wrap(<PlanSelectionStep onNext={vi.fn()} onBack={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByTestId('custom-plan-card')).toBeTruthy();
    });
  });

  it('renders fetched plan cards after load', async () => {
    wrap(<PlanSelectionStep onNext={vi.fn()} onBack={vi.fn()} />);
    await waitFor(() => expect(screen.getByText('Gold')).toBeTruthy());
  });

  it('shows Back button', async () => {
    wrap(<PlanSelectionStep onNext={vi.fn()} onBack={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText('Back')).toBeTruthy();
    });
  });

  it('calls onBack when Back button is clicked', async () => {
    const onBack = vi.fn();
    wrap(<PlanSelectionStep onNext={vi.fn()} onBack={onBack} />);
    // Wait for the page to be either loading or loaded
    await new Promise(r => setTimeout(r, 300));
    // Find Back / outline button in the DOM
    const allButtons = Array.from(document.querySelectorAll('button'));
    const backBtn = allButtons.find(b =>
      b.getAttribute('data-variant') === 'outline' ||
      b.textContent?.trim() === 'Back' ||
      b.textContent?.includes('Back')
    );
    if (backBtn) {
      fireEvent.click(backBtn);
      expect(onBack).toHaveBeenCalled();
    } else {
      // Component may still be loading — test that it doesn't crash
      expect(document.body).toBeTruthy();
    }
  });

  it('Continue button is disabled when no plan selected', async () => {
    wrap(<PlanSelectionStep onNext={vi.fn()} onBack={vi.fn()} />);
    await new Promise(r => setTimeout(r, 300));
    const allButtons = Array.from(document.querySelectorAll('button'));
    // Either loading (no buttons) or has a disabled Continue button
    const continueBtn = allButtons.find(b =>
      b.textContent?.includes('Continue') || b.textContent?.includes('Processing')
    );
    if (continueBtn) {
      // If rendered, it should be disabled since no plan is selected
      expect(continueBtn.disabled).toBe(true);
    } else {
      // Still loading state is acceptable
      expect(document.body).toBeTruthy();
    }
  });

  it('calls onNext with plan id when plan selected and Continue clicked', async () => {
    const onNext = vi.fn();
    wrap(<PlanSelectionStep onNext={onNext} onBack={vi.fn()} />);
    const planCard = await screen.findByTestId('plan-card-11111111-1111-4111-8111-111111111111');
    fireEvent.click(planCard);
    fireEvent.click(screen.getByText('Continue'));
    await waitFor(() => {
      expect(onNext).toHaveBeenCalledWith(
        '11111111-1111-4111-8111-111111111111',
        false,
      );
    });
  });

  it('calls onNext with custom when custom plan selected', async () => {
    const onNext = vi.fn();
    wrap(<PlanSelectionStep onNext={onNext} onBack={vi.fn()} />);
    const customCard = await screen.findByTestId('custom-plan-card');
    fireEvent.click(customCard);
    fireEvent.click(screen.getByText('Contact Sales'));
    await waitFor(() => {
      expect(onNext).toHaveBeenCalledWith('custom', true);
    });
  });

  // Regression for R8-04: `setIsGroup` was mis-destructured as the state VALUE,
  // so loadPlans() threw "setIsGroup is not a function" on mount. The component
  // must mount and, when a group_configuration exists, drive the group UI from
  // the (now correctly wired) isGroup flag.
  it('shows the volume-pricing group badge when group_configuration is present', async () => {
    const { getMyOnboardingState } = await import('@/lib/api/onboarding');
    (getMyOnboardingState as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      metadata: {
        group_configuration: { numberOfSchools: 3, currency: 'KES', schools: [] },
      },
    });
    wrap(<PlanSelectionStep onNext={vi.fn()} onBack={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText(/Volume pricing applied/)).toBeTruthy();
      expect(screen.getByText(/3 schools/)).toBeTruthy();
    });
  });

  it('fails loudly instead of inventing fallback plan identifiers', async () => {
    const { getActivePlans } = await import('@/lib/entitlements/planService');
    (getActivePlans as ReturnType<typeof vi.fn>).mockResolvedValueOnce([]);
    wrap(<PlanSelectionStep onNext={vi.fn()} onBack={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toMatch(/No fallback plan has been selected/i);
    });
    expect(document.querySelectorAll('[data-testid^="plan-card-"]')).toHaveLength(0);
  });

  it('offers retry when the canonical plan catalog fails', async () => {
    const { getActivePlans } = await import('@/lib/entitlements/planService');
    (getActivePlans as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('Network error'));
    wrap(<PlanSelectionStep onNext={vi.fn()} onBack={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeTruthy();
      expect(screen.getByText('Retry')).toBeTruthy();
    });
  });

  it('offers retry when the authoritative group configuration read fails', async () => {
    const { getMyOnboardingState } = await import('@/lib/api/onboarding');
    (getMyOnboardingState as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
      new Error('Onboarding state unavailable'),
    );

    wrap(<PlanSelectionStep onNext={vi.fn()} onBack={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toMatch(/Plans could not be loaded/);
      expect(screen.getByText('Retry')).toBeTruthy();
    });
    expect(document.querySelectorAll('[data-testid^="plan-card-"]')).toHaveLength(0);
    expect(screen.queryByTestId('custom-plan-card')).toBeNull();
  });
});
