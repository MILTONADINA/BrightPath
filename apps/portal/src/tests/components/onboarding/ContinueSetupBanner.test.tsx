import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/api/onboarding', () => ({
  getMyOnboardingState: vi.fn().mockResolvedValue({
    completed_at: null,
    current_step: 1,
    total_steps: 5,
  }),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, size, 'aria-label': ariaLabel }: any) => (
    <button data-testid="button" onClick={onClick} data-variant={variant} aria-label={ariaLabel}>
      {children}
    </button>
  ),
}));

import { ContinueSetupBanner } from '@/components/onboarding/ContinueSetupBanner';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('ContinueSetupBanner', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('renders without crashing', () => {
    const { container } = wrap(
      <ContinueSetupBanner persona="school_admin" onboardingRoute="/onboarding" />
    );
    expect(container).toBeTruthy();
  });

  it('shows banner text after async state loads', async () => {
    wrap(<ContinueSetupBanner persona="school_admin" onboardingRoute="/onboarding" />);
    await waitFor(() => {
      expect(screen.getByText('Continue where you left off')).toBeTruthy();
    });
  });

  it('shows progress step text', async () => {
    wrap(<ContinueSetupBanner persona="school_admin" onboardingRoute="/onboarding" />);
    await waitFor(() => {
      expect(screen.getByText(/Step 2 of 5 complete/)).toBeTruthy();
    });
  });

  it('shows Continue Setup button', async () => {
    wrap(<ContinueSetupBanner persona="school_admin" onboardingRoute="/onboarding" />);
    await waitFor(() => {
      expect(screen.getByText('Continue Setup')).toBeTruthy();
    });
  });

  it('dismiss button has correct aria-label', async () => {
    wrap(<ContinueSetupBanner persona="school_admin" onboardingRoute="/onboarding" />);
    await waitFor(() => {
      expect(screen.getByLabelText('Dismiss banner')).toBeTruthy();
    });
  });

  it('hides banner after dismiss clicked', async () => {
    wrap(<ContinueSetupBanner persona="school_admin" onboardingRoute="/onboarding" />);
    await waitFor(() => {
      expect(screen.getByText('Continue where you left off')).toBeTruthy();
    });
    fireEvent.click(screen.getByLabelText('Dismiss banner'));
    await waitFor(() => {
      expect(screen.queryByText('Continue where you left off')).toBeNull();
    });
  });

  it('sets sessionStorage key on dismiss', async () => {
    wrap(<ContinueSetupBanner persona="school_admin" onboardingRoute="/onboarding" />);
    await waitFor(() => {
      expect(screen.getByLabelText('Dismiss banner')).toBeTruthy();
    });
    fireEvent.click(screen.getByLabelText('Dismiss banner'));
    expect(sessionStorage.getItem('onboarding_banner_dismissed')).toBe('true');
  });

  it('does not show banner if already dismissed in session', async () => {
    sessionStorage.setItem('onboarding_banner_dismissed', 'true');
    wrap(<ContinueSetupBanner persona="school_admin" onboardingRoute="/onboarding" />);
    // Give time for async to resolve
    await new Promise(r => setTimeout(r, 50));
    expect(screen.queryByText('Continue where you left off')).toBeNull();
  });

  it('does not show banner when onboarding is completed', async () => {
    const { getMyOnboardingState } = await import('@/lib/api/onboarding');
    (getMyOnboardingState as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      completed_at: '2025-01-01',
      current_step: 5,
      total_steps: 5,
    });
    wrap(<ContinueSetupBanner persona="school_admin" onboardingRoute="/onboarding" />);
    await new Promise(r => setTimeout(r, 50));
    expect(screen.queryByText('Continue where you left off')).toBeNull();
  });

  it('does not show banner when current_step >= total_steps', async () => {
    const { getMyOnboardingState } = await import('@/lib/api/onboarding');
    (getMyOnboardingState as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      completed_at: null,
      current_step: 5,
      total_steps: 5,
    });
    wrap(<ContinueSetupBanner persona="school_admin" onboardingRoute="/onboarding" />);
    await new Promise(r => setTimeout(r, 50));
    expect(screen.queryByText('Continue where you left off')).toBeNull();
  });

  it('renders for end_user persona', () => {
    const { container } = wrap(
      <ContinueSetupBanner persona="end_user" onboardingRoute="/setup" />
    );
    expect(container).toBeTruthy();
  });

  it('shows unlock all features text', async () => {
    wrap(<ContinueSetupBanner persona="school_admin" onboardingRoute="/onboarding" />);
    await waitFor(() => {
      expect(screen.getByText(/unlock all features/)).toBeTruthy();
    });
  });
});
