import { afterEach, describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/hooks/useAcademicData', () => ({
  useClassSections: () => ({ data: null, isLoading: true, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

const tenant = vi.hoisted(() => ({ timezone: 'Africa/Nairobi' }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: tenant.timezone }, isLoading: false }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

import { MarkAttendanceTab } from '@/components/attendance/MarkAttendanceTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MarkAttendanceTab', () => {
  afterEach(() => {
    vi.useRealTimers();
    tenant.timezone = 'Africa/Nairobi';
  });

  it('shows the Mark Attendance form and a loading message while class sections load', () => {
    const { getByText, queryByText } = wrap(<MarkAttendanceTab />);
    expect(getByText('Mark Attendance')).toBeInTheDocument();
    expect(getByText('Class *')).toBeInTheDocument();
    expect(getByText('Date *')).toBeInTheDocument();
    expect(getByText('Loading classes…')).toBeInTheDocument();
    expect(queryByText(/No classes found/)).toBeNull();
  });

  it('seeds the attendance @db.Date from the tenant day', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-08-21T12:30:00.000Z'));
    tenant.timezone = 'Pacific/Kiritimati';

    const { container } = wrap(<MarkAttendanceTab />);

    // INV-TIME-001: UTC is Aug 21 while the tenant calendar is Aug 22.
    expect(container.querySelector('input[type="date"]')).toHaveValue('2026-08-22');
  });
});
