import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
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

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value }: any) => <div data-testid="progress" data-value={value} />,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, size, 'aria-label': ariaLabel }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} aria-label={ariaLabel} data-variant={variant}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: any) => <div data-testid="dropdown-menu">{children}</div>,
  DropdownMenuContent: ({ children }: any) => <div data-testid="dropdown-content">{children}</div>,
  DropdownMenuItem: ({ children, onClick }: any) => (
    <div data-testid="dropdown-item" onClick={onClick}>{children}</div>
  ),
  DropdownMenuTrigger: ({ children }: any) => <div data-testid="dropdown-trigger">{children}</div>,
}));

import { OnboardingLayout } from '@/components/onboarding/OnboardingLayout';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  children: <div data-testid="child-content">Step Content</div>,
  currentStep: 0,
  totalSteps: 5,
  title: 'School Setup',
  description: 'Let us configure your school',
};

describe('OnboardingLayout', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<OnboardingLayout {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('renders title', () => {
    wrap(<OnboardingLayout {...defaultProps} />);
    expect(screen.getByText('School Setup')).toBeTruthy();
  });

  it('renders description', () => {
    wrap(<OnboardingLayout {...defaultProps} />);
    expect(screen.getByText('Let us configure your school')).toBeTruthy();
  });

  it('renders step counter', () => {
    wrap(<OnboardingLayout {...defaultProps} />);
    expect(screen.getByText('Step 1 of 5')).toBeTruthy();
  });

  it('renders children', () => {
    wrap(<OnboardingLayout {...defaultProps} />);
    expect(screen.getByTestId('child-content')).toBeTruthy();
  });

  it('renders progress bar', () => {
    wrap(<OnboardingLayout {...defaultProps} />);
    expect(screen.getByTestId('progress')).toBeTruthy();
  });

  it('progress value is correct for step 0 of 5', () => {
    wrap(<OnboardingLayout {...defaultProps} currentStep={0} totalSteps={5} />);
    const progress = screen.getByTestId('progress');
    expect(Number(progress.getAttribute('data-value'))).toBeCloseTo(20);
  });

  it('progress value is correct for step 2 of 4', () => {
    wrap(<OnboardingLayout {...defaultProps} currentStep={2} totalSteps={4} />);
    const progress = screen.getByTestId('progress');
    expect(Number(progress.getAttribute('data-value'))).toBeCloseTo(75);
  });

  it('renders children content', () => {
    wrap(<OnboardingLayout {...defaultProps} />);
    expect(screen.getByText('Step Content')).toBeTruthy();
  });

  it('does not render Back button when showBack=false', () => {
    wrap(<OnboardingLayout {...defaultProps} showBack={false} />);
    expect(screen.queryByLabelText('Go back')).toBeNull();
  });

  it('renders Back button when showBack=true and onBack provided', () => {
    wrap(<OnboardingLayout {...defaultProps} showBack onBack={vi.fn()} />);
    expect(screen.getByLabelText('Go back')).toBeTruthy();
  });

  it('calls onBack when back button clicked', () => {
    const onBack = vi.fn();
    wrap(<OnboardingLayout {...defaultProps} showBack onBack={onBack} />);
    fireEvent.click(screen.getByLabelText('Go back'));
    expect(onBack).toHaveBeenCalled();
  });

  it('renders dropdown menu when onSaveAndContinueLater provided', () => {
    wrap(
      <OnboardingLayout {...defaultProps} onSaveAndContinueLater={vi.fn().mockResolvedValue(undefined)} />
    );
    expect(screen.getByTestId('dropdown-menu')).toBeTruthy();
  });

  it('does not render dropdown when onSaveAndContinueLater not provided', () => {
    wrap(<OnboardingLayout {...defaultProps} />);
    expect(screen.queryByTestId('dropdown-menu')).toBeNull();
  });

  it('renders progress saved footer text', () => {
    wrap(<OnboardingLayout {...defaultProps} />);
    expect(screen.getByText('Your progress is saved automatically')).toBeTruthy();
  });

  it('renders Save & Continue Later footer button when handler provided', () => {
    wrap(
      <OnboardingLayout {...defaultProps} onSaveAndContinueLater={vi.fn().mockResolvedValue(undefined)} />
    );
    expect(screen.getByText(/Save & Continue Later/)).toBeTruthy();
  });
});
