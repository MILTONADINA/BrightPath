import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useParams: () => ({}),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <h2 data-testid="card-title" {...props}>{children}</h2>,
  CardDescription: ({ children, ...props }: any) => <p data-testid="card-description" {...props}>{children}</p>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, ...props }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} type={type} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...props }: any) => <span data-testid="badge" data-variant={variant} {...props}>{children}</span>,
}));

import { TourStep } from '@/components/onboarding/steps/user/TourStep';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  onNext: vi.fn(),
  onSkip: vi.fn(),
  correlationId: 'corr-test-123',
  stepNumber: 6,
  totalSteps: 6,
};

describe('TourStep', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNavigate.mockClear();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<TourStep {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows Step 1 of 4 badge initially', () => {
    wrap(<TourStep {...defaultProps} />);
    expect(screen.getByText('Step 1 of 4')).toBeTruthy();
  });

  it('shows Dashboard Overview title initially', () => {
    wrap(<TourStep {...defaultProps} />);
    expect(screen.getByText('Dashboard Overview')).toBeTruthy();
  });

  it('shows dashboard description', () => {
    wrap(<TourStep {...defaultProps} />);
    expect(screen.getByText(/central hub for grades/)).toBeTruthy();
  });

  it('shows Next button on first step', () => {
    wrap(<TourStep {...defaultProps} />);
    expect(screen.getByText('Next')).toBeTruthy();
  });

  it('shows Skip Tour button when onSkip is provided', () => {
    wrap(<TourStep {...defaultProps} />);
    expect(screen.getByText('Skip Tour')).toBeTruthy();
  });

  it('does not show Skip Tour button when onSkip is not provided', () => {
    const { onSkip: _, ...propsWithoutSkip } = defaultProps;
    wrap(<TourStep {...propsWithoutSkip} />);
    expect(screen.queryByText('Skip Tour')).toBeNull();
  });

  it('calls onSkip when Skip Tour is clicked', () => {
    const onSkip = vi.fn();
    wrap(<TourStep {...defaultProps} onSkip={onSkip} />);
    fireEvent.click(screen.getByText('Skip Tour'));
    expect(onSkip).toHaveBeenCalledWith('Already familiar');
  });

  it('advances to next step when Next is clicked', () => {
    wrap(<TourStep {...defaultProps} />);
    fireEvent.click(screen.getByText('Next'));
    expect(screen.getByText('Step 2 of 4')).toBeTruthy();
  });

  it('shows View Grades title on second step', () => {
    wrap(<TourStep {...defaultProps} />);
    fireEvent.click(screen.getByText('Next'));
    expect(screen.getByText('View Grades')).toBeTruthy();
  });

  it('shows Finish Tour on last step', () => {
    wrap(<TourStep {...defaultProps} />);
    fireEvent.click(screen.getByText('Next')); // step 2
    fireEvent.click(screen.getByText('Next')); // step 3
    fireEvent.click(screen.getByText('Next')); // step 4
    expect(screen.getByText('Finish Tour')).toBeTruthy();
  });

  it('shows completion screen after finishing tour', () => {
    wrap(<TourStep {...defaultProps} />);
    fireEvent.click(screen.getByText('Next')); // step 2
    fireEvent.click(screen.getByText('Next')); // step 3
    fireEvent.click(screen.getByText('Next')); // step 4
    fireEvent.click(screen.getByText('Finish Tour'));
    expect(screen.getByText("You're All Set!")).toBeTruthy();
  });

  it('shows Go to Dashboard button on completion screen', () => {
    wrap(<TourStep {...defaultProps} />);
    fireEvent.click(screen.getByText('Next'));
    fireEvent.click(screen.getByText('Next'));
    fireEvent.click(screen.getByText('Next'));
    fireEvent.click(screen.getByText('Finish Tour'));
    expect(screen.getByText('Go to Dashboard')).toBeTruthy();
  });

  it('shows tip on first step', () => {
    wrap(<TourStep {...defaultProps} />);
    expect(screen.getByText(/revisit this tour/)).toBeTruthy();
  });

  it('delegates completion before the onboarding coordinator navigates', () => {
    const onNext = vi.fn();
    wrap(<TourStep {...defaultProps} onNext={onNext} />);
    fireEvent.click(screen.getByText('Next'));
    fireEvent.click(screen.getByText('Next'));
    fireEvent.click(screen.getByText('Next'));
    fireEvent.click(screen.getByText('Finish Tour'));
    fireEvent.click(screen.getByText('Go to Dashboard'));
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});
