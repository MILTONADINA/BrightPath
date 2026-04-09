/**
 * Tests for MonitoringDashboard page
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  Link: (p: any) => <a {...p} />,
}));

vi.mock('@/components/monitoring/SystemHealthDashboard', () => ({
  SystemHealthDashboard: () => <div data-testid="health-dashboard">Health</div>,
}));

vi.mock('@/components/monitoring/ErrorLogsTable', () => ({
  ErrorLogsTable: () => <div data-testid="error-logs">Errors</div>,
}));

vi.mock('@/components/monitoring/FeatureFlagsManager', () => ({
  FeatureFlagsManager: () => <div data-testid="feature-flags">Flags</div>,
}));

vi.mock('@/components/monitoring/SystemNotificationsList', () => ({
  SystemNotificationsList: () => <div data-testid="notifications">Notifications</div>,
}));

vi.mock('@/components/admin/CostMonitoringDashboard', () => ({
  CostMonitoringDashboard: () => <div data-testid="cost-dashboard">Cost</div>,
}));

import MonitoringDashboard from '@/pages/MonitoringDashboard';

describe('MonitoringDashboard page', () => {
  it('renders without crash', () => {
    render(<MonitoringDashboard />);
    expect(screen.getByText('System Monitoring')).toBeInTheDocument();
  });

  it('shows page description', () => {
    render(<MonitoringDashboard />);
    expect(screen.getByText('Monitor system health, errors, feature flags, notifications, and costs')).toBeInTheDocument();
  });

  it('shows all tab triggers', () => {
    render(<MonitoringDashboard />);
    expect(screen.getAllByText('Health').length).toBeGreaterThan(0);
    expect(screen.getByText('Errors')).toBeInTheDocument();
    expect(screen.getByText('Feature Flags')).toBeInTheDocument();
    expect(screen.getAllByText('Notifications').length).toBeGreaterThan(0);
    expect(screen.getByText('Cost')).toBeInTheDocument();
  });

  it('renders SystemHealthDashboard by default', () => {
    render(<MonitoringDashboard />);
    expect(screen.getByTestId('health-dashboard')).toBeInTheDocument();
  });

  it('has the root test id', () => {
    render(<MonitoringDashboard />);
    expect(screen.getByTestId('monitoring-dashboard-root')).toBeInTheDocument();
  });
});
