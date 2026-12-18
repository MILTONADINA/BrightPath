import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { subHours } from 'date-fns';
import type { Notification, PlatformNotifications } from '@/hooks/usePlatformNotifications';

const state = vi.hoisted(() => ({
  data: undefined as PlatformNotifications | undefined,
  isLoading: false,
  error: null as Error | null,
}));

vi.mock('@/hooks/usePlatformNotifications', () => ({
  usePlatformNotifications: () => ({ data: state.data, isLoading: state.isLoading, error: state.error }),
}));

vi.mock('recharts', () => {
  const none = () => null;
  return {
    ResponsiveContainer: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
    LineChart: none,
    Line: none,
    XAxis: none,
    YAxis: none,
    CartesianGrid: none,
    Tooltip: none,
    Legend: none,
  };
});

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <div data-testid="layout">{children}</div>,
}));

import NotificationCenter from '@/pages/platform/NotificationCenter';

const sentAt = subHours(new Date(), 2).toISOString();
const feeEmail: Notification = {
  id: 'n1',
  type: 'email',
  subject: 'Fee statement',
  recipient: 'parent@example.org',
  tenant_name: 'Nairobi Academy',
  status: 'opened',
  sent_at: sentAt,
};
const failedSms: Notification = {
  id: 'n2',
  type: 'sms',
  subject: 'Absence alert',
  recipient: '+254700000000',
  status: 'failed',
  sent_at: sentAt,
  error_message: 'Invalid number',
};

const available: PlatformNotifications = {
  available: true,
  notifications: [feeEmail, failedSms],
  dailyStats: [],
  totalSent: 8,
  delivered: 6,
  opened: 3,
  failed: 2,
};

function stat(title: string) {
  const el = screen.getByRole('heading', { name: title }).closest('.MuiPaper-root');
  if (!(el instanceof HTMLElement)) throw new Error(`no card for ${title}`);
  return el;
}

async function choose(comboboxIndex: number, option: string) {
  fireEvent.mouseDown(screen.getAllByRole('combobox')[comboboxIndex]);
  fireEvent.click(await screen.findByRole('option', { name: option }));
}

beforeEach(() => {
  state.data = available;
  state.isLoading = false;
  state.error = null;
});

describe('NotificationCenter', () => {
  it('shows only a progress indicator while loading', () => {
    state.isLoading = true;
    state.data = undefined;
    render(<NotificationCenter />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Notification Center' })).toBeNull();
  });

  it('shows the load-failure state when the read fails', () => {
    state.error = new Error('notifications read failed');
    state.data = undefined;
    render(<NotificationCenter />);
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByText('Total Sent')).toBeNull();
  });

  it('shows "Telemetry unavailable" with the reason, and no fabricated stats, when analytics are unavailable', () => {
    state.data = {
      ...available,
      available: false,
      unavailableReason: 'Delivery analytics are unavailable until provider outcomes are stored.',
    };
    render(<NotificationCenter />);
    expect(screen.getByRole('heading', { name: 'Notification Delivery Analytics' })).toBeInTheDocument();
    expect(screen.getByText('Telemetry unavailable')).toBeInTheDocument();
    expect(screen.getByText('Delivery analytics are unavailable until provider outcomes are stored.')).toBeInTheDocument();
    expect(screen.queryByText('Total Sent')).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('shows the delivery totals and the open rate', () => {
    render(<NotificationCenter />);
    expect(within(stat('Total Sent')).getByText('8')).toBeInTheDocument();
    expect(within(stat('Delivered')).getByText('6')).toBeInTheDocument();
    expect(within(stat('Opened')).getByText('3')).toBeInTheDocument();
    expect(within(stat('Opened')).getByText('37.5% open rate')).toBeInTheDocument();
    expect(within(stat('Failed')).getByText('2')).toBeInTheDocument();
  });

  it('shows the empty message when no notifications were sent', () => {
    state.data = { ...available, notifications: [], totalSent: 0, delivered: 0, opened: 0, failed: 0 };
    render(<NotificationCenter />);
    expect(screen.getByText('No notifications sent yet')).toBeInTheDocument();
    expect(within(stat('Opened')).getByText('0% open rate')).toBeInTheDocument();
  });

  it('lists each notification with subject, recipient, tenant, status and failure reason', () => {
    render(<NotificationCenter />);
    const emailRow = screen.getByText('Fee statement').closest('tr');
    const smsRow = screen.getByText('Absence alert').closest('tr');
    if (!emailRow || !smsRow) throw new Error('missing rows');
    expect(within(emailRow).getByText('parent@example.org')).toBeInTheDocument();
    expect(within(emailRow).getByText('Nairobi Academy')).toBeInTheDocument();
    expect(within(emailRow).getByText('Opened')).toBeInTheDocument();
    expect(within(emailRow).getByText('about 2 hours ago')).toBeInTheDocument();
    expect(within(smsRow).getByText('-')).toBeInTheDocument();
    expect(within(smsRow).getByText('Failed')).toBeInTheDocument();
    expect(within(smsRow).getByText('Invalid number')).toBeInTheDocument();
  });

  it('filters rows by search text on subject or recipient', () => {
    render(<NotificationCenter />);
    fireEvent.change(screen.getByPlaceholderText('Search...'), { target: { value: '+2547' } });
    expect(screen.getByText('Absence alert')).toBeInTheDocument();
    expect(screen.queryByText('Fee statement')).toBeNull();
    fireEvent.change(screen.getByPlaceholderText('Search...'), { target: { value: 'fee' } });
    expect(screen.getByText('Fee statement')).toBeInTheDocument();
    expect(screen.queryByText('Absence alert')).toBeNull();
  });

  it('filters rows by type and by status', async () => {
    render(<NotificationCenter />);
    await choose(0, 'SMS');
    expect(screen.getByText('Absence alert')).toBeInTheDocument();
    expect(screen.queryByText('Fee statement')).toBeNull();

    await choose(0, 'All Types');
    await choose(1, 'Opened');
    expect(screen.getByText('Fee statement')).toBeInTheDocument();
    expect(screen.queryByText('Absence alert')).toBeNull();
  });
});
