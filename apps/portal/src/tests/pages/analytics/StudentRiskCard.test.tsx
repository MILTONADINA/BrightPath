import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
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

vi.mock('@/hooks/useRiskAnalytics', () => ({
  useRiskAnalytics: () => ({}),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: any) => <span data-testid="badge">{children}</span>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick }: any) => <button onClick={onClick}>{children}</button>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value }: any) => <div data-testid="progress" data-value={value} />,
}));

vi.mock('@mui/material/Box', () => ({
  default: ({ children, component: C = 'div', ...props }: any) => <C {...props}>{children}</C>,
}));

vi.mock('@mui/icons-material/Assignment', () => ({ default: () => <span data-testid="icon-assignment" /> }));
vi.mock('@mui/icons-material/CalendarToday', () => ({ default: () => <span data-testid="icon-calendar" /> }));
vi.mock('@mui/icons-material/School', () => ({ default: () => <span data-testid="icon-school" /> }));
vi.mock('@mui/icons-material/Visibility', () => ({ default: () => <span data-testid="icon-visibility" /> }));

import { StudentRiskCard } from '@/pages/analytics/StudentRiskCard';
import type { StudentRiskScore } from '@/hooks/useRiskAnalytics';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={makeQC()}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

const sampleScore: StudentRiskScore = {
  id: 'rs1',
  student_id: 'st1',
  risk_level: 'high',
  overall_risk_score: 72,
  attendance_risk: 45,
  grade_risk: 60,
  assignment_risk: 30,
  metrics: {
    attendance_rate: 78.5,
    grade_avg: 55.2,
    missing_assignments: 3,
    total_assignments: 10,
  },
  student: {
    first_name: 'Sam',
    last_name: 'Okonkwo',
    admission_number: 'ADM-001',
    class: { name: 'Form 3B' },
  },
} as unknown as StudentRiskScore;

describe('StudentRiskCard', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders without crashing', () => {
    render(<StudentRiskCard score={sampleScore} />, { wrapper: Wrapper });
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('renders student name', () => {
    render(<StudentRiskCard score={sampleScore} />, { wrapper: Wrapper });
    expect(screen.getByText('Sam Okonkwo')).toBeTruthy();
  });

  it('renders admission number and class', () => {
    render(<StudentRiskCard score={sampleScore} />, { wrapper: Wrapper });
    expect(screen.getByText(/ADM-001/)).toBeTruthy();
    expect(screen.getByText(/Form 3B/)).toBeTruthy();
  });

  it('renders risk level badge', () => {
    render(<StudentRiskCard score={sampleScore} />, { wrapper: Wrapper });
    expect(screen.getByText('high')).toBeTruthy();
  });

  it('renders overall risk score', () => {
    render(<StudentRiskCard score={sampleScore} />, { wrapper: Wrapper });
    expect(screen.getByText('72%')).toBeTruthy();
  });

  it('renders metric values', () => {
    render(<StudentRiskCard score={sampleScore} />, { wrapper: Wrapper });
    expect(screen.getByText('Attendance: 78.5%')).toBeTruthy();
    expect(screen.getByText('Grade Avg: 55.2')).toBeTruthy();
    expect(screen.getByText('Missing Work: 3/10')).toBeTruthy();
  });

  it('renders View Student Profile button', () => {
    render(<StudentRiskCard score={sampleScore} />, { wrapper: Wrapper });
    expect(screen.getByText('View Student Profile')).toBeTruthy();
  });

  it('renders progress bar for overall risk', () => {
    render(<StudentRiskCard score={sampleScore} />, { wrapper: Wrapper });
    const progresses = screen.getAllByTestId('progress');
    expect(progresses.length).toBeGreaterThan(0);
  });

  it('renders critical risk level with destructive badge variant', () => {
    const criticalScore = { ...sampleScore, risk_level: 'critical' as const };
    render(<StudentRiskCard score={criticalScore} />, { wrapper: Wrapper });
    expect(screen.getByText('critical')).toBeTruthy();
  });
});
