import type { ReviewCueRow } from '@/lib/api/analytics';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1' }, hasRole: () => false }),
}));

vi.mock('@/lib/production-logger', () => ({ default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const refetchRisk = vi.fn();
const refetchEngagement = vi.fn();
const refetchClasses = vi.fn();
const mockUseReviewCues = vi.fn((): { data: ReviewCueRow[]; isLoading: boolean; error: Error | null; refetch: () => void } => ({ data: [], isLoading: false, error: null, refetch: refetchRisk }));
const mockUseStudentEngagement = vi.fn(() => ({ data: [], isLoading: false, error: null, refetch: refetchEngagement }));
const mockUseClassComparison = vi.fn(() => ({ data: [], isLoading: false, error: null as Error | null, refetch: refetchClasses }));

vi.mock('@/hooks/useAdvancedAnalytics', () => ({
  useReviewCues: () => mockUseReviewCues(),
  useStudentEngagement: () => mockUseStudentEngagement(),
  useClassComparison: () => mockUseClassComparison(),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <div data-testid="error-state">{title}<button onClick={retry}>Retry</button></div>,
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title }: any) => <div data-testid="page-header">{title}</div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children }: any) => <td>{children}</td>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: any) => <span data-testid="badge">{children}</span>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value }: any) => <div data-testid="progress" data-value={value} />,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: any) => <div>{children}</div>,
  TabsContent: ({ children }: any) => <div>{children}</div>,
  TabsList: ({ children }: any) => <div>{children}</div>,
  TabsTrigger: ({ children }: any) => <button>{children}</button>,
}));

vi.mock('@mui/material/Box', () => ({
  default: ({ children, component: C = 'div', ...props }: any) => <C {...props}>{children}</C>,
}));

vi.mock('@mui/material/CircularProgress', () => ({ default: () => <div data-testid="circular-progress" /> }));
vi.mock('@mui/icons-material/Analytics', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/TrendingUp', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/Warning', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/School', () => ({ default: () => <span /> }));

import AdvancedAnalyticsDashboard from '@/pages/analytics/AdvancedAnalyticsDashboard';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={makeQC()}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('AdvancedAnalyticsDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseReviewCues.mockReturnValue({ data: [], isLoading: false, error: null, refetch: refetchRisk });
    mockUseStudentEngagement.mockReturnValue({ data: [], isLoading: false, error: null, refetch: refetchEngagement });
    mockUseClassComparison.mockReturnValue({ data: [], isLoading: false, error: null, refetch: refetchClasses });
  });

  it('renders page header', () => {
    render(<AdvancedAnalyticsDashboard />, { wrapper: Wrapper });
    expect(screen.getByText('Advanced Analytics')).toBeTruthy();
  });

  it('renders stat cards', () => {
    render(<AdvancedAnalyticsDashboard />, { wrapper: Wrapper });
    expect(screen.getAllByText('Review Cues')[0]).toBeTruthy();
    expect(screen.getByText('Avg Engagement')).toBeTruthy();
    expect(screen.getByText('Class Avg Score')).toBeTruthy();
    expect(screen.getByText('Classes Tracked')).toBeTruthy();
  });

  it('renders tab triggers', () => {
    render(<AdvancedAnalyticsDashboard />, { wrapper: Wrapper });
    expect(screen.getAllByText('Review Cues').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Engagement')).toBeTruthy();
    expect(screen.getByText('Classes')).toBeTruthy();
  });

  it('shows no review cues message when empty', () => {
    render(<AdvancedAnalyticsDashboard />, { wrapper: Wrapper });
    expect(screen.getByText('No review cues right now')).toBeTruthy();
  });

  it('FR-007 renders a suggested cue with reasons and no risk score or at-risk label', () => {
    mockUseReviewCues.mockReturnValue({
      data: [
        {
          studentId: 's1',
          name: 'Amina Hassan',
          admissionNumber: 'ADM-001',
          class: 'Form 3 East',
          cue: {
            reasonCodes: ['LOW_ATTENDANCE_SIGNAL', 'LOW_ACADEMIC_SIGNAL'],
            sources: ['attendance', 'grades'],
            missingSources: [],
            limits: 'A prompt for human review, not a finding.',
            state: 'SUGGESTED',
          },
        },
      ],
      isLoading: false,
      error: null,
      refetch: refetchRisk,
    });
    const { container } = render(<AdvancedAnalyticsDashboard />, { wrapper: Wrapper });
    expect(screen.getByText('Amina Hassan')).toBeTruthy();
    expect(screen.getByText('Suggested - needs review')).toBeTruthy();
    expect(
      screen.getByText('Recorded attendance is below the usual range, Recorded grades are below the usual range'),
    ).toBeTruthy();
    expect(container.textContent).not.toMatch(/at.risk/i);
    expect(container.textContent).not.toMatch(/risk score/i);
  });

  it('shows error state when error exists', () => {
    mockUseStudentEngagement.mockReturnValueOnce({
      data: [],
      isLoading: false,
      error: new Error('Failed'),
      refetch: refetchEngagement,
    } as any);
    render(<AdvancedAnalyticsDashboard />, { wrapper: Wrapper });
    expect(screen.getByTestId('error-state')).toBeTruthy();
  });

  it.each(['risk', 'classes'] as const)('keeps a failed %s read distinct and retries every dashboard slice', (failedRead) => {
    if (failedRead === 'risk') mockUseReviewCues.mockReturnValue({ data: [], isLoading: false, error: new Error('risk unavailable'), refetch: refetchRisk });
    else mockUseClassComparison.mockReturnValue({ data: [], isLoading: false, error: new Error('classes unavailable'), refetch: refetchClasses });
    render(<AdvancedAnalyticsDashboard />, { wrapper: Wrapper });
    expect(screen.getByTestId('error-state')).toBeTruthy();
    expect(screen.queryByText('Review Cues')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(refetchRisk).toHaveBeenCalledOnce();
    expect(refetchEngagement).toHaveBeenCalledOnce();
    expect(refetchClasses).toHaveBeenCalledOnce();
  });
});
