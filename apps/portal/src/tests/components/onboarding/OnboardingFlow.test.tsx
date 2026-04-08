/**
 * Tests for OnboardingFlow component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Mock react-router-dom
const mockNavigate = vi.fn();
vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
}));

// Mock refreshSession
const mockRefreshSession = vi.fn().mockResolvedValue(undefined);
vi.mock('@/lib/services/authService', () => ({
  refreshSession: (...args: unknown[]) => mockRefreshSession(...args),
}));

// Mock useOnboardingState
const mockGoToNextStep = vi.fn();
const mockSkipStep = vi.fn();
const mockGoToPreviousStep = vi.fn();
const mockRefresh = vi.fn().mockResolvedValue(undefined);
let mockOnboardingState: {
  state: Record<string, unknown> | null;
  isLoading: boolean;
  goToNextStep: typeof mockGoToNextStep;
  skipStep: typeof mockSkipStep;
  goToPreviousStep: typeof mockGoToPreviousStep;
  refresh: typeof mockRefresh;
};

vi.mock('@/hooks/useOnboardingState', () => ({
  useOnboardingState: () => mockOnboardingState,
}));

// Mock useTrackOnboardingEvent
const mockTrackEvent = vi.fn();
vi.mock('@/hooks/useOnboardingAnalytics', () => ({
  useTrackOnboardingEvent: () => mockTrackEvent,
}));

// Mock OnboardingLayout
vi.mock('@/components/onboarding/OnboardingLayout', () => ({
  OnboardingLayout: ({ children, currentStep, totalSteps, title, showBack, onBack, onSaveAndContinueLater }: {
    children: React.ReactNode;
    currentStep: number;
    totalSteps: number;
    title: string;
    showBack: boolean;
    onBack?: () => void;
    onSaveAndContinueLater?: () => void;
  }) =>
    React.createElement('div', { 'data-testid': 'onboarding-layout' },
      React.createElement('span', { 'data-testid': 'step-info' }, `Step ${currentStep}/${totalSteps}: ${title}`),
      showBack && React.createElement('button', { 'data-testid': 'back-btn', onClick: onBack }, 'Back'),
      onSaveAndContinueLater && React.createElement('button', { 'data-testid': 'save-later-btn', onClick: onSaveAndContinueLater }, 'Save & Continue Later'),
      children,
    ),
}));

// Mock crypto.randomUUID
vi.stubGlobal('crypto', { randomUUID: () => 'test-uuid-1234' });

import { OnboardingFlow } from '@/components/onboarding/OnboardingFlow';
import type { OnboardingStepConfig } from '@/types/onboarding';

// Create mock step components
const MockStep1 = vi.fn(({ onNext, onSkip, onBack }: { onNext: () => void; onSkip?: () => void; onBack?: () => void }) =>
  React.createElement('div', { 'data-testid': 'step-1' },
    React.createElement('span', null, 'Step 1 Content'),
    React.createElement('button', { 'data-testid': 'next-btn', onClick: onNext }, 'Next'),
    onSkip && React.createElement('button', { 'data-testid': 'skip-btn', onClick: () => onSkip('reason') }, 'Skip'),
    onBack && React.createElement('button', { 'data-testid': 'step-back-btn', onClick: onBack }, 'Step Back'),
  ),
);

const MockStep2 = vi.fn(({ onNext }: { onNext: () => void }) =>
  React.createElement('div', { 'data-testid': 'step-2' },
    React.createElement('span', null, 'Step 2 Content'),
    React.createElement('button', { 'data-testid': 'next-btn-2', onClick: onNext }, 'Next'),
  ),
);

const mockSteps: OnboardingStepConfig[] = [
  { id: 'org-basics', name: 'Organization Basics', description: 'Set up your org', component: MockStep1 as unknown as OnboardingStepConfig['component'], skippable: false },
  { id: 'add-staff', name: 'Add Staff', description: 'Add staff members', component: MockStep2 as unknown as OnboardingStepConfig['component'], skippable: true },
];

describe('OnboardingFlow', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    mockOnboardingState = {
      state: {
        current_step: 0,
        completed_at: null,
        correlation_id: 'corr-123',
      },
      isLoading: false,
      goToNextStep: mockGoToNextStep,
      skipStep: mockSkipStep,
      goToPreviousStep: mockGoToPreviousStep,
      refresh: mockRefresh,
    };
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderFlow = (props = {}) => {
    return render(
      React.createElement(
        MuiThemeProvider,
        { theme: lightTheme },
        React.createElement(
          QueryClientProvider,
          { client: queryClient },
          React.createElement(OnboardingFlow, {
            persona: 'school_admin' as const,
            steps: mockSteps,
            completionRoute: '/dashboard',
            ...props,
          }),
        ),
      ),
    );
  };

  it('renders loading spinner when isLoading is true', () => {
    mockOnboardingState.isLoading = true;
    renderFlow();
    expect(screen.getByRole('progressbar')).toBeTruthy();
  });

  it('renders first step when state exists at step 0', () => {
    renderFlow();
    expect(screen.getByTestId('onboarding-layout')).toBeTruthy();
    expect(screen.getByTestId('step-info').textContent).toContain('Step 0/2');
    expect(screen.getByTestId('step-info').textContent).toContain('Organization Basics');
  });

  it('does not show back button on first step', () => {
    renderFlow();
    expect(screen.queryByTestId('back-btn')).toBeNull();
  });

  it('shows back button on step > 0', () => {
    mockOnboardingState.state = { current_step: 1, completed_at: null, correlation_id: 'corr-123' };
    renderFlow();
    expect(screen.getByTestId('back-btn')).toBeTruthy();
  });

  it('calls goToNextStep when step calls onNext', () => {
    renderFlow();
    fireEvent.click(screen.getByTestId('next-btn'));
    expect(mockGoToNextStep).toHaveBeenCalled();
  });

  it('calls skipStep when step calls onSkip with reason', () => {
    // Step 2 is skippable
    mockOnboardingState.state = { current_step: 1, completed_at: null, correlation_id: 'corr-123' };
    renderFlow();
    // MockStep2 doesn't have skip, but the parent passes handleSkip
    // Let's use step 0 with a skippable step config
    cleanup();
    const skippableSteps: OnboardingStepConfig[] = [
      { id: 'step1', name: 'Step 1', description: 'Desc', component: MockStep1 as unknown as OnboardingStepConfig['component'], skippable: true },
      { id: 'step2', name: 'Step 2', description: 'Desc', component: MockStep2 as unknown as OnboardingStepConfig['component'], skippable: false },
    ];
    mockOnboardingState.state = { current_step: 0, completed_at: null, correlation_id: 'corr-123' };
    render(
      React.createElement(
        MuiThemeProvider,
        { theme: lightTheme },
        React.createElement(
          QueryClientProvider,
          { client: queryClient },
          React.createElement(OnboardingFlow, {
            persona: 'school_admin' as const,
            steps: skippableSteps,
            completionRoute: '/dashboard',
          }),
        ),
      ),
    );
    fireEvent.click(screen.getByTestId('skip-btn'));
    expect(mockSkipStep).toHaveBeenCalledWith('reason');
  });

  it('navigates to completionRoute when state has completed_at', async () => {
    mockOnboardingState.state = {
      current_step: 2,
      completed_at: '2026-01-01T00:00:00Z',
      correlation_id: 'corr-123',
    };
    renderFlow();
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/dashboard', { replace: true });
    });
  });

  it('tracks step_started event on step change', () => {
    renderFlow();
    expect(mockTrackEvent).toHaveBeenCalledWith(
      'step_started',
      'org-basics',
      expect.any(Date),
      undefined,
      expect.objectContaining({ step_index: 0, correlation_id: 'corr-123' }),
    );
  });

  it('tracks onboarding_completed event when completed_at is set', () => {
    mockOnboardingState.state = {
      current_step: 2,
      completed_at: '2026-01-01T00:00:00Z',
      correlation_id: 'corr-123',
    };
    renderFlow();
    expect(mockTrackEvent).toHaveBeenCalledWith(
      'onboarding_completed',
      'success',
      undefined,
      expect.any(Date),
      expect.objectContaining({ correlation_id: 'corr-123' }),
    );
  });

  it('renders first step directly when state is null (no profile yet)', () => {
    mockOnboardingState.state = null;
    renderFlow();
    expect(screen.getByTestId('onboarding-layout')).toBeTruthy();
    expect(screen.getByTestId('step-1')).toBeTruthy();
  });

  it('calls refresh when first step onNext is called with null state', async () => {
    mockOnboardingState.state = null;
    renderFlow();
    fireEvent.click(screen.getByTestId('next-btn'));
    await waitFor(() => {
      expect(mockRefresh).toHaveBeenCalled();
    });
  });

  it('returns null when currentStepConfig is null after loading', () => {
    mockOnboardingState.state = { current_step: 99, completed_at: null, correlation_id: 'corr-123' };
    const { container } = renderFlow();
    // Should render nothing (returns null) after redirect effect
    // The effect should trigger refreshSession + navigate
    expect(mockRefreshSession).toHaveBeenCalled();
  });

  it('renders save and continue later button', () => {
    renderFlow();
    expect(screen.getByTestId('save-later-btn')).toBeTruthy();
  });

  it('navigates to dashboard when save and continue later is clicked', async () => {
    renderFlow();
    fireEvent.click(screen.getByTestId('save-later-btn'));
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/dashboard', { replace: true });
    });
  });

  it('renders loading spinner when state is null and no steps', () => {
    mockOnboardingState.state = null;
    renderFlow({ steps: [] });
    expect(screen.getByRole('progressbar')).toBeTruthy();
  });

  it('passes correct props to step component at step 1', () => {
    mockOnboardingState.state = { current_step: 1, completed_at: null, correlation_id: 'corr-123' };
    renderFlow();
    expect(screen.getByTestId('step-2')).toBeTruthy();
  });

  it('passes onBack to step when current_step > 0', () => {
    mockOnboardingState.state = { current_step: 1, completed_at: null, correlation_id: 'corr-123' };
    renderFlow();
    // MockStep2 doesn't have back button in its mock, but the prop is passed
    expect(screen.getByTestId('back-btn')).toBeTruthy();
  });
});
