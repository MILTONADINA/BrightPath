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
  CardDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...props }: any) => <span data-testid="badge" data-variant={variant} {...props}>{children}</span>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value, ...props }: any) => <div data-testid="progress" data-value={value} {...props} />,
}));

import { CoursePerformanceCard } from '@/components/grades/CoursePerformanceCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const sampleCourses = [
  {
    courseId: 'c1',
    courseName: 'Mathematics',
    courseCode: 'MATH101',
    averageScore: 75,
    highestScore: 98,
    lowestScore: 45,
    totalStudents: 30,
    passRate: 85,
    trend: 'up' as const,
  },
  {
    courseId: 'c2',
    courseName: 'English',
    courseCode: 'ENG101',
    averageScore: 52,
    highestScore: 90,
    lowestScore: 30,
    totalStudents: 25,
    passRate: 60,
    trend: 'down' as const,
  },
];

describe('CoursePerformanceCard', () => {
  it('renders the card', () => {
    wrap(<CoursePerformanceCard courses={sampleCourses} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Course Performance title', () => {
    wrap(<CoursePerformanceCard courses={sampleCourses} />);
    expect(screen.getByText('Course Performance')).toBeTruthy();
  });

  it('shows description', () => {
    wrap(<CoursePerformanceCard courses={sampleCourses} />);
    expect(screen.getByText('Average performance across all courses')).toBeTruthy();
  });

  it('shows empty state when no courses', () => {
    wrap(<CoursePerformanceCard courses={[]} />);
    expect(screen.getByText('No course data available')).toBeTruthy();
  });

  it('renders course names', () => {
    wrap(<CoursePerformanceCard courses={sampleCourses} />);
    expect(screen.getByText('Mathematics')).toBeTruthy();
    expect(screen.getByText('English')).toBeTruthy();
  });

  it('renders course codes as badges', () => {
    wrap(<CoursePerformanceCard courses={sampleCourses} />);
    expect(screen.getByText('MATH101')).toBeTruthy();
    expect(screen.getByText('ENG101')).toBeTruthy();
  });

  it('renders average scores', () => {
    wrap(<CoursePerformanceCard courses={sampleCourses} />);
    expect(screen.getByText('75.0%')).toBeTruthy();
    expect(screen.getByText('52.0%')).toBeTruthy();
  });

  it('renders student counts', () => {
    wrap(<CoursePerformanceCard courses={sampleCourses} />);
    expect(screen.getByText('30 students')).toBeTruthy();
    expect(screen.getByText('25 students')).toBeTruthy();
  });

  it('renders progress bars for pass rates', () => {
    wrap(<CoursePerformanceCard courses={sampleCourses} />);
    const bars = screen.getAllByTestId('progress');
    expect(bars.length).toBeGreaterThanOrEqual(2);
  });

  it('renders Excellent badge for high-scoring course', () => {
    wrap(<CoursePerformanceCard courses={sampleCourses} />);
    expect(screen.getByText('Excellent')).toBeTruthy();
  });

  it('renders Good badge for medium-scoring course', () => {
    wrap(<CoursePerformanceCard courses={sampleCourses} />);
    expect(screen.getByText('Good')).toBeTruthy();
  });

  it('renders highest scores', () => {
    wrap(<CoursePerformanceCard courses={sampleCourses} />);
    expect(screen.getByText('98.0%')).toBeTruthy();
  });

  it('renders lowest scores', () => {
    wrap(<CoursePerformanceCard courses={sampleCourses} />);
    expect(screen.getByText('45.0%')).toBeTruthy();
  });

  it('renders pass rate labels', () => {
    wrap(<CoursePerformanceCard courses={sampleCourses} />);
    const passRateLabels = screen.getAllByText('Pass Rate');
    expect(passRateLabels.length).toBe(2);
  });

  it('renders Needs Improvement badge for low-scoring course', () => {
    const lowCourse = [{
      courseId: 'c3',
      courseName: 'Science',
      courseCode: 'SCI101',
      averageScore: 40,
      highestScore: 60,
      lowestScore: 20,
      totalStudents: 10,
      passRate: 30,
      trend: 'stable' as const,
    }];
    wrap(<CoursePerformanceCard courses={lowCourse} />);
    expect(screen.getByText('Needs Improvement')).toBeTruthy();
  });
});
