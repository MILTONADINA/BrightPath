import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const navigateMock = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => navigateMock, useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

import PrincipalReports from '@/pages/principal/PrincipalReports';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PrincipalReports', () => {
  it('shows the Reports & Insights heading and both report shortcuts as keyboard-focusable', () => {
    const { getByRole, getByLabelText } = wrap(<PrincipalReports />);
    expect(getByRole('heading', { level: 1, name: 'Reports & Insights' })).toBeTruthy();
    expect(getByLabelText('Open academic performance reports')).toHaveAttribute('tabindex', '0');
    expect(getByLabelText('Open attendance reports and insights')).toHaveAttribute('tabindex', '0');
  });

  it('does not render a dead "Export Report" button', () => {
    const { queryByText } = wrap(<PrincipalReports />);
    expect(queryByText('Export Report')).toBeNull();
  });

  it('navigates to /reports when the Academic Performance card is clicked', () => {
    navigateMock.mockClear();
    const { getByLabelText } = wrap(<PrincipalReports />);
    fireEvent.click(getByLabelText('Open academic performance reports'));
    expect(navigateMock).toHaveBeenCalledWith('/reports');
  });

  it('navigates to /analytics when the Attendance Reports card is activated via keyboard', () => {
    navigateMock.mockClear();
    const { getByLabelText } = wrap(<PrincipalReports />);
    fireEvent.keyDown(getByLabelText('Open attendance reports and insights'), { key: 'Enter' });
    expect(navigateMock).toHaveBeenCalledWith('/analytics');
  });
});
