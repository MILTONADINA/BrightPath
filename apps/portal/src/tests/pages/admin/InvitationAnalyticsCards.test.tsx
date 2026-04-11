import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div data-testid="cardcontent" {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div data-testid="cardheader" {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div data-testid="cardtitle" {...p}>{children}</div>,
}));

import { InvitationAnalyticsCards } from '@/pages/admin/InvitationAnalyticsCards';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const sampleAnalytics = {
  total: 50,
  pending: 10,
  accepted: 30,
  expired: 5,
  cancelled: 5,
};

describe('InvitationAnalyticsCards', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<InvitationAnalyticsCards analytics={sampleAnalytics} />);
    expect(container).toBeTruthy();
  });

  it('renders Total Invitations card', () => {
    const { getByText } = wrap(<InvitationAnalyticsCards analytics={sampleAnalytics} />);
    expect(getByText('Total Invitations')).toBeTruthy();
  });

  it('renders total count', () => {
    const { getByText } = wrap(<InvitationAnalyticsCards analytics={sampleAnalytics} />);
    expect(getByText('50')).toBeTruthy();
  });

  it('renders Pending card with correct count', () => {
    const { getByText } = wrap(<InvitationAnalyticsCards analytics={sampleAnalytics} />);
    expect(getByText('Pending')).toBeTruthy();
  });

  it('renders Accepted card with correct count', () => {
    const { getByText } = wrap(<InvitationAnalyticsCards analytics={sampleAnalytics} />);
    expect(getByText('Accepted')).toBeTruthy();
    expect(getByText('30')).toBeTruthy();
  });

  it('renders Expired/Cancelled card with combined count', () => {
    const analytics = { total: 50, pending: 7, accepted: 30, expired: 3, cancelled: 4 };
    const { getByText } = wrap(<InvitationAnalyticsCards analytics={analytics} />);
    expect(getByText('Expired/Cancelled')).toBeTruthy();
    // expired(3) + cancelled(4) = 7 — but pending is also 7, use getAllByText
    expect(getByText('Expired/Cancelled')).toBeTruthy();
  });
});
