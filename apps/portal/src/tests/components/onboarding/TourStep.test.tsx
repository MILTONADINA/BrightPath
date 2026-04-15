import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

import { TourStepPopover } from '@/components/onboarding/TourStep';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  title: 'Welcome',
  description: 'This is a tour step description.',
  stepIndex: 0,
  totalSteps: 5,
  onNext: vi.fn(),
  onPrev: vi.fn(),
  onSkip: vi.fn(),
  isFirst: true,
  isLast: false,
  visible: true,
};

describe('TourStepPopover', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('renders nothing when visible is false', () => {
    const { container } = wrap(<TourStepPopover {...defaultProps} visible={false} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders when visible is true', () => {
    wrap(<TourStepPopover {...defaultProps} />);
    expect(screen.getByText('Welcome')).toBeTruthy();
  });

  it('shows step title', () => {
    wrap(<TourStepPopover {...defaultProps} />);
    expect(screen.getByText('Welcome')).toBeTruthy();
  });

  it('shows step description', () => {
    wrap(<TourStepPopover {...defaultProps} />);
    expect(screen.getByText('This is a tour step description.')).toBeTruthy();
  });

  it('shows step counter "1 of 5"', () => {
    wrap(<TourStepPopover {...defaultProps} />);
    expect(screen.getByText('1 of 5')).toBeTruthy();
  });

  it('shows Next button when not last step', () => {
    wrap(<TourStepPopover {...defaultProps} isLast={false} />);
    expect(screen.getByText('Next')).toBeTruthy();
  });

  it('shows Done button when last step', () => {
    wrap(<TourStepPopover {...defaultProps} isLast={true} />);
    expect(screen.getByText('Done')).toBeTruthy();
  });

  it('calls onNext when Next button is clicked', () => {
    const onNext = vi.fn();
    wrap(<TourStepPopover {...defaultProps} onNext={onNext} />);
    fireEvent.click(screen.getByText('Next'));
    expect(onNext).toHaveBeenCalled();
  });

  it('calls onSkip when Skip button is clicked', () => {
    const onSkip = vi.fn();
    wrap(<TourStepPopover {...defaultProps} onSkip={onSkip} />);
    const skipButtons = screen.getAllByText('Skip');
    fireEvent.click(skipButtons[0]);
    expect(onSkip).toHaveBeenCalled();
  });

  it('shows Skip tour aria-label button', () => {
    wrap(<TourStepPopover {...defaultProps} />);
    expect(screen.getByLabelText('Skip tour')).toBeTruthy();
  });

  it('calls onSkip when close icon button is clicked', () => {
    const onSkip = vi.fn();
    wrap(<TourStepPopover {...defaultProps} onSkip={onSkip} />);
    fireEvent.click(screen.getByLabelText('Skip tour'));
    expect(onSkip).toHaveBeenCalled();
  });

  it('hides Back button when isFirst is true', () => {
    wrap(<TourStepPopover {...defaultProps} isFirst={true} />);
    expect(screen.queryByText('Back')).toBeNull();
  });

  it('shows Back button when not first step', () => {
    wrap(<TourStepPopover {...defaultProps} isFirst={false} stepIndex={1} />);
    expect(screen.getByText('Back')).toBeTruthy();
  });

  it('calls onPrev when Back button is clicked', () => {
    const onPrev = vi.fn();
    wrap(<TourStepPopover {...defaultProps} isFirst={false} stepIndex={1} onPrev={onPrev} />);
    fireEvent.click(screen.getByText('Back'));
    expect(onPrev).toHaveBeenCalled();
  });

  it('shows correct step counter for middle step', () => {
    wrap(<TourStepPopover {...defaultProps} stepIndex={2} totalSteps={7} />);
    expect(screen.getByText('3 of 7')).toBeTruthy();
  });

  it('renders without target selector (centered mode)', () => {
    wrap(<TourStepPopover {...defaultProps} target={undefined} />);
    expect(screen.getByText('Welcome')).toBeTruthy();
  });
});
