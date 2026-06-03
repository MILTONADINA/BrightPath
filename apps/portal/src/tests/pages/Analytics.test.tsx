/**
 * Tests for Analytics page
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, value }: any) => <div data-testid={`tab-content-${value}`}>{children}</div>,
  TabsList: ({ children }: any) => <div data-testid="tabs-list">{children}</div>,
  TabsTrigger: ({ children, value }: any) => <button data-testid={`tab-trigger-${value}`}>{children}</button>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/FeatureGate', () => ({
  FeatureGate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/components/analytics/AnalyticsOverview', () => ({
  AnalyticsOverview: () => <div data-testid="analytics-overview">AnalyticsOverview</div>,
}));

vi.mock('@/components/analytics/StudentAnalytics', () => ({
  StudentAnalytics: () => <div data-testid="student-analytics">StudentAnalytics</div>,
}));

vi.mock('@/components/analytics/AcademicAnalytics', () => ({
  AcademicAnalytics: () => <div data-testid="academic-analytics">AcademicAnalytics</div>,
}));

vi.mock('@/components/analytics/FinancialAnalytics', () => ({
  FinancialAnalytics: () => <div data-testid="financial-analytics">FinancialAnalytics</div>,
}));

vi.mock('@/components/analytics/AttendanceAnalytics', () => ({
  AttendanceAnalytics: () => <div data-testid="attendance-analytics">AttendanceAnalytics</div>,
}));

vi.mock('@/components/analytics/AttendanceAlertsCard', () => ({
  AttendanceAlertsCard: () => <div data-testid="attendance-alerts">AttendanceAlertsCard</div>,
}));

vi.mock('@/components/analytics/PerformanceTrendsCard', () => ({
  PerformanceTrendsCard: () => <div data-testid="performance-trends">PerformanceTrendsCard</div>,
}));

vi.mock('@/components/analytics/FeeCollectionCard', () => ({
  FeeCollectionCard: () => <div data-testid="fee-collection">FeeCollectionCard</div>,
}));

import Analytics from '@/pages/Analytics';

describe('Analytics page', () => {
  it('renders the page heading', () => {
    render(<Analytics />);
    expect(screen.getByText('Analytics & Reports')).toBeInTheDocument();
  });

  it('renders the page description', () => {
    render(<Analytics />);
    expect(screen.getByText(/Comprehensive insights into your school/i)).toBeInTheDocument();
  });

  it('renders quick stat labels', () => {
    render(<Analytics />);
    // These labels appear both as stat cards and as tab triggers
    expect(screen.getAllByText(/Students/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/Academic/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/Financial/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/Attendance/i).length).toBeGreaterThanOrEqual(2);
  });

  it('renders all tab triggers', () => {
    render(<Analytics />);
    expect(screen.getByTestId('tab-trigger-overview')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-students')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-academic')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-financial')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-attendance')).toBeInTheDocument();
  });

  it('renders child tab components', () => {
    render(<Analytics />);
    expect(screen.getByTestId('analytics-overview')).toBeInTheDocument();
    expect(screen.getByTestId('student-analytics')).toBeInTheDocument();
    expect(screen.getByTestId('academic-analytics')).toBeInTheDocument();
    expect(screen.getByTestId('financial-analytics')).toBeInTheDocument();
    expect(screen.getByTestId('attendance-analytics')).toBeInTheDocument();
  });

  it('renders attendance alerts and fee collection in overview', () => {
    render(<Analytics />);
    expect(screen.getByTestId('attendance-alerts')).toBeInTheDocument();
    expect(screen.getByTestId('fee-collection')).toBeInTheDocument();
  });

  it('renders performance trends in academic tab', () => {
    render(<Analytics />);
    expect(screen.getByTestId('performance-trends')).toBeInTheDocument();
  });

  it('renders stat card values', () => {
    render(<Analytics />);
    // Quick stat values
    const analyticsText = screen.getByText('Analytics');
    expect(analyticsText).toBeInTheDocument();
    expect(screen.getByText('Performance')).toBeInTheDocument();
    expect(screen.getByText('Reports')).toBeInTheDocument();
    expect(screen.getByText('Tracking')).toBeInTheDocument();
  });

  it('renders tabs container', () => {
    render(<Analytics />);
    expect(screen.getByTestId('tabs')).toBeInTheDocument();
    expect(screen.getByTestId('tabs-list')).toBeInTheDocument();
  });
});
