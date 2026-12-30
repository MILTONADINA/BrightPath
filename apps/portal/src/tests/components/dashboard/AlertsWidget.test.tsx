import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { AlertItem } from '@/lib/api/analytics/advanced-overview';

const aw = vi.hoisted(() => ({
  data: undefined as AlertItem[] | undefined,
  isLoading: false,
  error: null as Error | null,
  refetch: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => aw.navigate };
});
vi.mock('@/hooks/useDashboardData', () => ({
  useRecentAlerts: () => ({ data: aw.data, isLoading: aw.isLoading, error: aw.error, refetch: aw.refetch }),
}));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

import { AlertsWidget } from '@/components/dashboard/AlertsWidget';

const alert = (id: string, message: string, priority: AlertItem['priority']): AlertItem => ({
  id, type: 'warning', title: 'Attendance', message, priority, created_at: '2026-03-01T08:00:00Z', dismissed: false,
});

beforeEach(() => {
  aw.data = [];
  aw.isLoading = false;
  aw.error = null;
  aw.refetch.mockReset();
  aw.navigate.mockReset();
});

describe('AlertsWidget', () => {
  it('shows the card title and no "All clear" claim while alerts load', () => {
    aw.isLoading = true;
    render(<AlertsWidget />);
    expect(screen.getByText('Alerts & Notifications')).toBeInTheDocument();
    expect(screen.queryByText('All clear!')).toBeNull();
  });

  it('shows a retryable unavailable state instead of All clear when the read fails', () => {
    aw.error = new Error('alerts offline');
    render(<AlertsWidget />);
    expect(screen.getByText('Alerts unavailable')).toBeInTheDocument();
    expect(screen.queryByText('All clear!')).toBeNull();
  });

  it('says All clear when there are no alerts', () => {
    render(<AlertsWidget />);
    expect(screen.getByText('All clear!')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /View All Alerts/ })).toBeNull();
  });

  it('lists each alert with a count and sends the user to analytics from an alert or View All', () => {
    aw.data = [alert('a1', '12 students absent 3+ days', 'high'), alert('a2', 'Fee collection below target', 'medium')];
    render(<AlertsWidget />);
    expect(screen.getByText('12 students absent 3+ days')).toBeInTheDocument();
    expect(screen.getByText('Fee collection below target')).toBeInTheDocument();
    expect(screen.getAllByText('WARNING')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'View All Alerts (2)' }));
    expect(aw.navigate).toHaveBeenCalledWith('/analytics');
  });
});
