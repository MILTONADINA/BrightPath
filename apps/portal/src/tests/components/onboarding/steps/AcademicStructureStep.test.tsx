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

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: { children: React.ReactNode }) => <div data-testid="card-content">{children}</div>,
  CardHeader: ({ children }: { children: React.ReactNode }) => <div data-testid="card-header">{children}</div>,
  CardTitle: ({ children }: { children: React.ReactNode }) => <h2 data-testid="card-title">{children}</h2>,
  CardDescription: ({ children }: { children: React.ReactNode }) => <p data-testid="card-description">{children}</p>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, size }: { children: React.ReactNode; onClick?: () => void; variant?: string; size?: string }) => (
    <button data-testid="button" onClick={onClick} data-variant={variant} data-size={size}>{children}</button>
  ),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: { children: React.ReactNode }) => <div data-testid="alert">{children}</div>,
  AlertDescription: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: { children: React.ReactNode }) => <div data-testid="tabs">{children}</div>,
  TabsList: ({ children }: { children: React.ReactNode }) => <div data-testid="tabs-list">{children}</div>,
  TabsTrigger: ({ children, value }: { children: React.ReactNode; value: string }) => (
    <button data-testid={`tab-${value}`}>{children}</button>
  ),
  TabsContent: ({ children, value }: { children: React.ReactNode; value: string }) => (
    <div data-testid={`tab-content-${value}`}>{children}</div>
  ),
}));

vi.mock('@/components/academic/AcademicYearsTab', () => ({
  AcademicYearsTab: () => <div data-testid="academic-years-tab">Academic Years</div>,
}));

vi.mock('@/components/academic/TermsTab', () => ({
  TermsTab: () => <div data-testid="terms-tab">Terms</div>,
}));

vi.mock('@/components/academic/ProgramsTab', () => ({
  ProgramsTab: () => <div data-testid="programs-tab">Programs</div>,
}));

vi.mock('@/components/academic/ClassSectionsTab', () => ({
  ClassSectionsTab: () => <div data-testid="class-sections-tab">Class Sections</div>,
}));

vi.mock('@/components/academic/CoursesTab', () => ({
  CoursesTab: () => <div data-testid="courses-tab">Courses</div>,
}));

import { AcademicStructureStep } from '@/components/onboarding/steps/AcademicStructureStep';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  onNext: vi.fn(),
  onSkip: vi.fn(),
  correlationId: 'corr-123',
  stepNumber: 2,
  totalSteps: 10,
};

describe('AcademicStructureStep', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('renders without crashing', () => {
    const { container } = wrap(<AcademicStructureStep {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows Academic Structure Setup title', () => {
    wrap(<AcademicStructureStep {...defaultProps} />);
    expect(screen.getByText('Academic Structure Setup')).toBeTruthy();
  });

  it('shows step number and total', () => {
    wrap(<AcademicStructureStep {...defaultProps} />);
    expect(screen.getByText(`Step ${defaultProps.stepNumber + 1} of ${defaultProps.totalSteps}`)).toBeTruthy();
  });

  it('renders info alert about setup', () => {
    wrap(<AcademicStructureStep {...defaultProps} />);
    expect(screen.getByTestId('alert')).toBeTruthy();
  });

  it('shows setting up academic structure message', () => {
    wrap(<AcademicStructureStep {...defaultProps} />);
    expect(screen.getByText(/Setting up your academic structure/)).toBeTruthy();
  });

  it('renders tabs component', () => {
    wrap(<AcademicStructureStep {...defaultProps} />);
    expect(screen.getByTestId('tabs')).toBeTruthy();
  });

  it('shows Academic Years tab', () => {
    wrap(<AcademicStructureStep {...defaultProps} />);
    expect(screen.getByTestId('tab-years')).toBeTruthy();
  });

  it('shows Terms tab', () => {
    wrap(<AcademicStructureStep {...defaultProps} />);
    expect(screen.getByTestId('tab-terms')).toBeTruthy();
  });

  it('shows Programs tab', () => {
    wrap(<AcademicStructureStep {...defaultProps} />);
    expect(screen.getByTestId('tab-programs')).toBeTruthy();
  });

  it('shows Classes tab', () => {
    wrap(<AcademicStructureStep {...defaultProps} />);
    expect(screen.getByTestId('tab-classes')).toBeTruthy();
  });

  it('shows Courses tab', () => {
    wrap(<AcademicStructureStep {...defaultProps} />);
    expect(screen.getByTestId('tab-courses')).toBeTruthy();
  });

  it('shows Continue button', () => {
    wrap(<AcademicStructureStep {...defaultProps} />);
    expect(screen.getByText(/Continue/)).toBeTruthy();
  });

  it('calls onNext when Continue is clicked', () => {
    const onNext = vi.fn();
    wrap(<AcademicStructureStep {...defaultProps} onNext={onNext} />);
    fireEvent.click(screen.getByText(/Continue/));
    expect(onNext).toHaveBeenCalled();
  });

  it('shows Skip for Now button when onSkip is provided', () => {
    wrap(<AcademicStructureStep {...defaultProps} />);
    expect(screen.getByText('Skip for Now')).toBeTruthy();
  });

  it('calls onSkip when Skip for Now is clicked', () => {
    const onSkip = vi.fn();
    wrap(<AcademicStructureStep {...defaultProps} onSkip={onSkip} />);
    fireEvent.click(screen.getByText('Skip for Now'));
    expect(onSkip).toHaveBeenCalledWith('Will set up academic structure later');
  });

  it('shows setup later link button', () => {
    wrap(<AcademicStructureStep {...defaultProps} />);
    expect(screen.getByText(/I'll set this up later/)).toBeTruthy();
  });

  it('does not show Skip button when onSkip is not provided', () => {
    const { onSkip: _, ...propsWithoutSkip } = defaultProps;
    wrap(<AcademicStructureStep {...propsWithoutSkip} />);
    expect(screen.queryByText('Skip for Now')).toBeNull();
  });
});
