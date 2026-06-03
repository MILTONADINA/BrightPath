import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="card-description" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value, ...props }: any) => <div data-testid="progress" data-value={value} {...props} />,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...props }: any) => (
    <span data-testid="badge" data-variant={variant} {...props}>{children}</span>
  ),
}));

vi.mock('@mui/icons-material/AccessTime', () => ({ default: (props: any) => <svg data-testid="icon-access-time" {...props} /> }));
vi.mock('@mui/icons-material/EmojiEvents', () => ({ default: (props: any) => <svg data-testid="icon-emoji-events" {...props} /> }));
vi.mock('@mui/icons-material/GpsFixed', () => ({ default: (props: any) => <svg data-testid="icon-gps-fixed" {...props} /> }));
vi.mock('@mui/icons-material/TrendingUp', () => ({ default: (props: any) => <svg data-testid="icon-trending-up" {...props} /> }));

import { StaffPerformanceCard } from '@/components/staff/StaffPerformanceCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockMetrics = {
  classesAssigned: 5,
  attendanceRate: 95,
  gradingCompliance: 88,
  studentSatisfaction: 92,
};

describe('StaffPerformanceCard', () => {
  it('renders the card', () => {
    wrap(<StaffPerformanceCard staffId="staff-1" metrics={mockMetrics} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('renders Performance Metrics title', () => {
    wrap(<StaffPerformanceCard staffId="staff-1" metrics={mockMetrics} />);
    expect(screen.getByText('Performance Metrics')).toBeTruthy();
  });

  it('renders the card description', () => {
    wrap(<StaffPerformanceCard staffId="staff-1" metrics={mockMetrics} />);
    expect(screen.getByText('Key performance indicators')).toBeTruthy();
  });

  it('renders Classes Assigned metric label', () => {
    wrap(<StaffPerformanceCard staffId="staff-1" metrics={mockMetrics} />);
    expect(screen.getByText('Classes Assigned')).toBeTruthy();
  });

  it('renders classes assigned value', () => {
    wrap(<StaffPerformanceCard staffId="staff-1" metrics={mockMetrics} />);
    expect(screen.getByText('5')).toBeTruthy();
  });

  it('renders Attendance Rate metric label', () => {
    wrap(<StaffPerformanceCard staffId="staff-1" metrics={mockMetrics} />);
    expect(screen.getByText('Attendance Rate')).toBeTruthy();
  });

  it('renders attendance rate value with percent', () => {
    wrap(<StaffPerformanceCard staffId="staff-1" metrics={mockMetrics} />);
    expect(screen.getByText('95%')).toBeTruthy();
  });

  it('renders Grading Compliance metric label', () => {
    wrap(<StaffPerformanceCard staffId="staff-1" metrics={mockMetrics} />);
    expect(screen.getByText('Grading Compliance')).toBeTruthy();
  });

  it('renders grading compliance value with percent', () => {
    wrap(<StaffPerformanceCard staffId="staff-1" metrics={mockMetrics} />);
    expect(screen.getByText('88%')).toBeTruthy();
  });

  it('renders Student Satisfaction metric label', () => {
    wrap(<StaffPerformanceCard staffId="staff-1" metrics={mockMetrics} />);
    expect(screen.getByText('Student Satisfaction')).toBeTruthy();
  });

  it('renders student satisfaction value with percent', () => {
    wrap(<StaffPerformanceCard staffId="staff-1" metrics={mockMetrics} />);
    expect(screen.getByText('92%')).toBeTruthy();
  });

  it('renders progress bars for rate metrics', () => {
    wrap(<StaffPerformanceCard staffId="staff-1" metrics={mockMetrics} />);
    const progressBars = screen.getAllByTestId('progress');
    expect(progressBars.length).toBe(3);
  });

  it('renders overall rating badge', () => {
    wrap(<StaffPerformanceCard staffId="staff-1" metrics={mockMetrics} />);
    expect(screen.getByText('Excellent')).toBeTruthy();
  });

  it('renders Overall Rating label', () => {
    wrap(<StaffPerformanceCard staffId="staff-1" metrics={mockMetrics} />);
    expect(screen.getByText('Overall Rating')).toBeTruthy();
  });

  it('renders with default metrics when none provided', () => {
    wrap(<StaffPerformanceCard staffId="staff-1" />);
    expect(screen.getByText('Performance Metrics')).toBeTruthy();
    expect(screen.getByText('0')).toBeTruthy();
  });

  it('renders correct progress value for attendance rate', () => {
    wrap(<StaffPerformanceCard staffId="staff-1" metrics={mockMetrics} />);
    const progressBars = screen.getAllByTestId('progress');
    const attendanceBar = progressBars.find(p => p.getAttribute('data-value') === '95');
    expect(attendanceBar).toBeTruthy();
  });

  it('accepts different staffId values', () => {
    wrap(<StaffPerformanceCard staffId="staff-xyz" metrics={mockMetrics} />);
    expect(screen.getByText('Performance Metrics')).toBeTruthy();
  });
});
