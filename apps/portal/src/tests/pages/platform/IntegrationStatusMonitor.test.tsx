import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { subMinutes } from 'date-fns';
import type { IntegrationHealth } from '@/lib/api/platform';

const api = vi.hoisted(() => ({
  get: vi.fn<(path: string) => Promise<{ data: IntegrationHealth[] }>>(),
}));

vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: api.get } }));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <div data-testid="layout">{children}</div>,
}));

import IntegrationStatusMonitor from '@/pages/platform/IntegrationStatusMonitor';

const checked = subMinutes(new Date(), 5).toISOString();
const db: IntegrationHealth = {
  id: 'database',
  name: 'Database',
  description: 'Primary Postgres',
  category: 'storage',
  status: 'operational',
  configured: true,
  response_time_ms: 42,
  last_checked_at: checked,
};
const sms: IntegrationHealth = {
  id: 'sms',
  name: 'SMS gateway',
  description: 'Outbound SMS',
  category: 'sms',
  status: 'down',
  configured: true,
  response_time_ms: 900,
  last_checked_at: checked,
  last_error: 'connect ETIMEDOUT',
};
const email: IntegrationHealth = {
  id: 'email',
  name: 'Email provider',
  description: 'Transactional email',
  category: 'email',
  status: 'not_configured',
  configured: false,
  response_time_ms: null,
  last_checked_at: checked,
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <IntegrationStatusMonitor />
    </QueryClientProvider>,
  );
}

function stat(title: string) {
  const el = screen.getByText(title).closest('.MuiPaper-root');
  if (!(el instanceof HTMLElement)) throw new Error(`no card for ${title}`);
  return el;
}

beforeEach(() => {
  api.get.mockReset();
});

describe('IntegrationStatusMonitor', () => {
  it('probes GET /platform/integrations/health and shows a progress indicator meanwhile', async () => {
    api.get.mockReturnValue(new Promise(() => {}));
    renderPage();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/platform/integrations/health'));
    expect(screen.queryByRole('heading', { name: 'Integration Status' })).toBeNull();
  });

  it('shows the probe-failure state with a working retry when the probe fails', async () => {
    api.get.mockRejectedValueOnce(new Error('probe failed'));
    renderPage();
    expect(await screen.findByText('Failed to probe integrations')).toBeInTheDocument();
    expect(screen.queryByText('No integrations to report')).toBeNull();

    api.get.mockResolvedValueOnce({ data: [db] });
    fireEvent.click(screen.getByRole('button', { name: /retry|try again/i }));
    expect(await screen.findByText('Database')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('shows the honest empty state when the probe reports no integrations', async () => {
    api.get.mockResolvedValue({ data: [] });
    renderPage();
    expect(await screen.findByText('No integrations to report')).toBeInTheDocument();
    expect(within(stat('Operational')).getByText('0')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('lists each integration with category, status, latency, last error and counts per status', async () => {
    api.get.mockResolvedValue({ data: [db, sms, email] });
    renderPage();
    await screen.findByRole('table');

    const dbRow = screen.getByText('Database').closest('tr');
    const smsRow = screen.getByText('SMS gateway').closest('tr');
    const emailRow = screen.getByText('Email provider').closest('tr');
    if (!dbRow || !smsRow || !emailRow) throw new Error('missing rows');

    expect(within(dbRow).getByText('operational')).toBeInTheDocument();
    expect(within(dbRow).getByText('42ms')).toBeInTheDocument();
    expect(within(dbRow).getByText('5 minutes ago')).toBeInTheDocument();
    expect(within(smsRow).getByText('down')).toBeInTheDocument();
    expect(within(smsRow).getByText('connect ETIMEDOUT')).toBeInTheDocument();
    expect(within(smsRow).getByText('900ms')).toBeInTheDocument();
    expect(within(emailRow).getByText('not configured')).toBeInTheDocument();
    expect(within(emailRow).getByText('N/A')).toBeInTheDocument();

    expect(within(stat('Operational')).getByText('1')).toBeInTheDocument();
    expect(within(stat('Degraded')).getByText('0')).toBeInTheDocument();
    expect(within(stat('Down')).getByText('1')).toBeInTheDocument();
    expect(within(stat('Not Configured')).getByText('1')).toBeInTheDocument();
  });

  it('Check All re-runs the real probe and shows the new result', async () => {
    api.get.mockResolvedValueOnce({ data: [sms] });
    renderPage();
    expect(await screen.findByText('down')).toBeInTheDocument();

    api.get.mockResolvedValueOnce({ data: [{ ...sms, status: 'operational', last_error: undefined }] });
    fireEvent.click(screen.getByRole('button', { name: /check all/i }));
    expect(await screen.findByText('operational')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledTimes(2);
    expect(api.get).toHaveBeenLastCalledWith('/platform/integrations/health');
    expect(screen.queryByText('connect ETIMEDOUT')).toBeNull();
  });
});
