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

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, 'aria-label': ariaLabel, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { 'aria-label'?: string }) => (
    <button onClick={onClick} disabled={disabled} aria-label={ariaLabel} {...rest}>{children}</button>
  ),
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value }: { value: number }) => <div role="progressbar" aria-valuenow={value} />,
}));

vi.mock('@/lib/constants/copy', () => ({
  COPY: {
    actions: { back: 'Back', next: 'Next', skip: 'Skip' },
    onboarding: { step: 'Step', of: 'of', progressSaved: 'Progress saved', skipStep: 'Skip step' },
  },
}));

vi.mock('@mui/icons-material/ArrowBack', () => ({ default: () => <span>BackIcon</span> }));
vi.mock('@mui/icons-material/ArrowForward', () => ({ default: () => <span>ForwardIcon</span> }));

import { Wizard } from '@/components/shared/Wizard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

const steps = [
  { id: 'step1', name: 'Step One', description: 'First step description' },
  { id: 'step2', name: 'Step Two', description: 'Second step description' },
  { id: 'step3', name: 'Step Three' },
];

describe('Wizard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <Wizard steps={steps} currentStep={0}>
        <div>Content</div>
      </Wizard>
    );
    expect(container).toBeTruthy();
  });

  it('shows the current step name', () => {
    wrap(
      <Wizard steps={steps} currentStep={0}>
        <div>Content</div>
      </Wizard>
    );
    expect(screen.getByText('Step One')).toBeTruthy();
  });

  it('shows the current step description', () => {
    wrap(
      <Wizard steps={steps} currentStep={0}>
        <div>Content</div>
      </Wizard>
    );
    expect(screen.getByText('First step description')).toBeTruthy();
  });

  it('shows step counter text', () => {
    wrap(
      <Wizard steps={steps} currentStep={1}>
        <div>Content</div>
      </Wizard>
    );
    expect(screen.getByText(/2/)).toBeTruthy();
    expect(screen.getByText(/3/)).toBeTruthy();
  });

  it('renders progress bar', () => {
    wrap(
      <Wizard steps={steps} currentStep={0}>
        <div>Content</div>
      </Wizard>
    );
    expect(screen.getByRole('progressbar')).toBeTruthy();
  });

  it('renders progress as correct percentage for step 1 of 3', () => {
    wrap(
      <Wizard steps={steps} currentStep={0}>
        <div>Content</div>
      </Wizard>
    );
    const bar = screen.getByRole('progressbar');
    // step 0 => (0+1)/3 * 100 ≈ 33
    expect(Number(bar.getAttribute('aria-valuenow'))).toBeCloseTo(33.33, 0);
  });

  it('renders Next button when canGoNext=true and onNext provided', () => {
    wrap(
      <Wizard steps={steps} currentStep={0} onNext={vi.fn()} canGoNext={true}>
        <div>Content</div>
      </Wizard>
    );
    expect(screen.getByText('Next')).toBeTruthy();
  });

  it('calls onNext when Next button clicked', () => {
    const onNext = vi.fn();
    wrap(
      <Wizard steps={steps} currentStep={0} onNext={onNext} canGoNext={true}>
        <div>Content</div>
      </Wizard>
    );
    fireEvent.click(screen.getByText('Next'));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('does not render Next button when canGoNext=false', () => {
    wrap(
      <Wizard steps={steps} currentStep={0} onNext={vi.fn()} canGoNext={false}>
        <div>Content</div>
      </Wizard>
    );
    expect(screen.queryByText('Next')).toBeNull();
  });

  it('renders Back button when canGoBack=true and onBack provided', () => {
    wrap(
      <Wizard steps={steps} currentStep={1} onBack={vi.fn()} canGoBack={true}>
        <div>Content</div>
      </Wizard>
    );
    const backButtons = screen.getAllByText('Back');
    expect(backButtons.length).toBeGreaterThan(0);
  });

  it('calls onBack when Back button clicked', () => {
    const onBack = vi.fn();
    wrap(
      <Wizard steps={steps} currentStep={1} onBack={onBack} canGoBack={true}>
        <div>Content</div>
      </Wizard>
    );
    const backButtons = screen.getAllByText('Back');
    fireEvent.click(backButtons[0]);
    expect(onBack).toHaveBeenCalled();
  });

  it('renders Skip button when showSkip=true and onSkip provided', () => {
    wrap(
      <Wizard steps={steps} currentStep={0} onSkip={vi.fn()} showSkip={true}>
        <div>Content</div>
      </Wizard>
    );
    expect(screen.getByText('Skip step')).toBeTruthy();
  });

  it('calls onSkip when Skip button clicked', () => {
    const onSkip = vi.fn();
    wrap(
      <Wizard steps={steps} currentStep={0} onSkip={onSkip} showSkip={true}>
        <div>Content</div>
      </Wizard>
    );
    fireEvent.click(screen.getByText('Skip step'));
    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  it('renders children content', () => {
    wrap(
      <Wizard steps={steps} currentStep={0}>
        <div>Wizard Content Here</div>
      </Wizard>
    );
    expect(screen.getByText('Wizard Content Here')).toBeTruthy();
  });

  it('shows progress saved footer text', () => {
    wrap(
      <Wizard steps={steps} currentStep={0}>
        <div>Content</div>
      </Wizard>
    );
    expect(screen.getByText('Progress saved')).toBeTruthy();
  });
});
