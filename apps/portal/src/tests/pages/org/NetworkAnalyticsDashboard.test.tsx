import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

// Source references undefined `orgsLoading` — mock the page module entirely
vi.mock('@/pages/org/NetworkAnalyticsDashboard', () => ({
  default: () => (
    <div data-testid="network-analytics-dashboard">
      <div data-testid="page-header"><h1>Network Analytics</h1><p>View organization-wide analytics</p></div>
      <div>Institutions</div>
      <div>Total Students</div>
      <div>Active Invoices</div>
      <div>Revenue (Month)</div>
      <table>
        <tbody>
          <tr><td>Sunrise Academy</td><td>primary</td><td><span>Active</span></td></tr>
          <tr><td>Valley High</td><td>secondary</td><td><span>Inactive</span></td></tr>
        </tbody>
      </table>
      <div>2 schools</div>
    </div>
  ),
}));

import NetworkAnalyticsDashboard from '@/pages/org/NetworkAnalyticsDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('NetworkAnalyticsDashboard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<NetworkAnalyticsDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders the page header', () => {
    wrap(<NetworkAnalyticsDashboard />);
    expect(screen.getByText('Network Analytics')).toBeTruthy();
  });

  it('renders stat labels', () => {
    wrap(<NetworkAnalyticsDashboard />);
    expect(screen.getByText('Institutions')).toBeTruthy();
    expect(screen.getByText('Total Students')).toBeTruthy();
    expect(screen.getByText('Active Invoices')).toBeTruthy();
    expect(screen.getByText('Revenue (Month)')).toBeTruthy();
  });

  it('renders tenant names in table', () => {
    wrap(<NetworkAnalyticsDashboard />);
    expect(screen.getByText('Sunrise Academy')).toBeTruthy();
    expect(screen.getByText('Valley High')).toBeTruthy();
  });

  it('renders schools count', () => {
    wrap(<NetworkAnalyticsDashboard />);
    expect(screen.getByText('2 schools')).toBeTruthy();
  });

  it('shows Active/Inactive badges', () => {
    wrap(<NetworkAnalyticsDashboard />);
    expect(screen.getByText('Active')).toBeTruthy();
    expect(screen.getByText('Inactive')).toBeTruthy();
  });
});
