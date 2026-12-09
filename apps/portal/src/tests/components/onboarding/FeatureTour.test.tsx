import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    roles: [],
    hasRole: () => false,
    isLoading: false,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/onboarding/featureTourHooks', () => ({
  useStudentTour: () => [],
  useParentTour: () => [],
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, 'aria-label': ariaLabel }: any) => (
    <button
      data-testid="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      data-variant={variant}
    >
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, role, 'aria-modal': ariaModal, 'aria-labelledby': ariaLabelledBy }: any) => (
    <div
      data-testid="tour-card"
      role={role}
      aria-modal={ariaModal}
      aria-labelledby={ariaLabelledBy}
    >
      {children}
    </div>
  ),
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardFooter: ({ children }: any) => <div data-testid="card-footer">{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children, id }: any) => <h2 id={id}>{children}</h2>,
}));

import { FeatureTour } from '@/components/onboarding/FeatureTour';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

const tourSteps = [
  { title: 'Welcome!', content: 'This is the first step.' },
  { title: 'Dashboard', content: 'Here is your dashboard.' },
  { title: 'Done!', content: 'All done.' },
];

const STORAGE_KEY = 'onboarding-tour-completed';

describe('FeatureTour', () => {
  beforeEach(() => {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem('feature-tour-completed');
  });

  it('renders without crashing', () => {
    const { container } = wrap(
      <FeatureTour steps={tourSteps} onComplete={vi.fn()} storageKey={STORAGE_KEY} />
    );
    expect(container).toBeTruthy();
  });

  it('shows tour when localStorage key is not set', () => {
    wrap(<FeatureTour steps={tourSteps} onComplete={vi.fn()} storageKey={STORAGE_KEY} />);
    expect(screen.getByText('Welcome!')).toBeTruthy();
  });

  it('does not show tour when localStorage key is already set', () => {
    localStorage.setItem(STORAGE_KEY, 'true');
    wrap(<FeatureTour steps={tourSteps} onComplete={vi.fn()} storageKey={STORAGE_KEY} />);
    expect(screen.queryByText('Welcome!')).toBeNull();
  });

  it('shows first step content', () => {
    wrap(<FeatureTour steps={tourSteps} onComplete={vi.fn()} storageKey={STORAGE_KEY} />);
    expect(screen.getByText('This is the first step.')).toBeTruthy();
  });

  it('renders step counter 1 / 3', () => {
    wrap(<FeatureTour steps={tourSteps} onComplete={vi.fn()} storageKey={STORAGE_KEY} />);
    expect(screen.getByText('1 / 3')).toBeTruthy();
  });

  it('renders Next button on first step', () => {
    wrap(<FeatureTour steps={tourSteps} onComplete={vi.fn()} storageKey={STORAGE_KEY} />);
    expect(screen.getByText('Next')).toBeTruthy();
  });

  it('renders Back button disabled on first step', () => {
    wrap(<FeatureTour steps={tourSteps} onComplete={vi.fn()} storageKey={STORAGE_KEY} />);
    const backBtn = screen.getByLabelText('Previous step') as HTMLButtonElement;
    expect(backBtn.disabled).toBe(true);
  });

  it('clicking Next advances to second step', () => {
    wrap(<FeatureTour steps={tourSteps} onComplete={vi.fn()} storageKey={STORAGE_KEY} />);
    fireEvent.click(screen.getByLabelText('Next step'));
    expect(screen.getByText('Dashboard')).toBeTruthy();
    expect(screen.getByText('Here is your dashboard.')).toBeTruthy();
  });

  it('clicking Next shows step 2 of 3', () => {
    wrap(<FeatureTour steps={tourSteps} onComplete={vi.fn()} storageKey={STORAGE_KEY} />);
    fireEvent.click(screen.getByLabelText('Next step'));
    expect(screen.getByText('2 / 3')).toBeTruthy();
  });

  it('clicking Back from step 2 returns to step 1', () => {
    wrap(<FeatureTour steps={tourSteps} onComplete={vi.fn()} storageKey={STORAGE_KEY} />);
    fireEvent.click(screen.getByLabelText('Next step'));
    fireEvent.click(screen.getByLabelText('Previous step'));
    expect(screen.getByText('Welcome!')).toBeTruthy();
  });

  it('shows Finish button on last step', () => {
    wrap(<FeatureTour steps={tourSteps} onComplete={vi.fn()} storageKey={STORAGE_KEY} />);
    fireEvent.click(screen.getByLabelText('Next step'));
    fireEvent.click(screen.getByLabelText('Next step'));
    expect(screen.getByText('Finish')).toBeTruthy();
  });

  it('calls onComplete when Finish clicked', () => {
    const onComplete = vi.fn();
    wrap(<FeatureTour steps={tourSteps} onComplete={onComplete} storageKey={STORAGE_KEY} />);
    fireEvent.click(screen.getByLabelText('Next step'));
    fireEvent.click(screen.getByLabelText('Next step'));
    fireEvent.click(screen.getByLabelText('Finish tour'));
    expect(onComplete).toHaveBeenCalled();
  });

  it('sets localStorage key on completion', () => {
    wrap(<FeatureTour steps={tourSteps} onComplete={vi.fn()} storageKey={STORAGE_KEY} />);
    fireEvent.click(screen.getByLabelText('Next step'));
    fireEvent.click(screen.getByLabelText('Next step'));
    fireEvent.click(screen.getByLabelText('Finish tour'));
    expect(localStorage.getItem(STORAGE_KEY)).toBe('true');
  });

  it('calls onComplete when clicking close button', () => {
    const onComplete = vi.fn();
    wrap(<FeatureTour steps={tourSteps} onComplete={onComplete} storageKey={STORAGE_KEY} />);
    fireEvent.click(screen.getByLabelText('Close tour'));
    expect(onComplete).toHaveBeenCalled();
  });

  it('renders overlay', () => {
    wrap(<FeatureTour steps={tourSteps} onComplete={vi.fn()} storageKey={STORAGE_KEY} />);
    expect(screen.getByLabelText('Feature tour overlay')).toBeTruthy();
  });
});
