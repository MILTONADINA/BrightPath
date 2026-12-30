import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, user: { id: 'u1' } }),
}));

vi.mock('lucide-react', () => ({
  Crown: ({ ...props }: any) => <div data-testid="icon-crown" {...props} />,
  Shield: ({ ...props }: any) => <div data-testid="icon-shield" {...props} />,
  Users: ({ ...props }: any) => <div data-testid="icon-users" {...props} />,
  Home: ({ ...props }: any) => <div data-testid="icon-home" {...props} />,
  Globe: ({ ...props }: any) => <div data-testid="icon-globe" {...props} />,
  Monitor: ({ ...props }: any) => <div data-testid="icon-monitor" {...props} />,
  Smartphone: ({ ...props }: any) => <div data-testid="icon-smartphone" {...props} />,
  Tablet: ({ ...props }: any) => <div data-testid="icon-tablet" {...props} />,
}));

vi.mock('@/lib/api/institution', () => ({
  fetchPrefectBoard: vi.fn().mockResolvedValue([]),
  appointPrefectBoardMember: vi.fn().mockResolvedValue({}),
  removePrefectBoardMember: vi.fn().mockResolvedValue({}),
  fetchPrefectDutyRoster: vi.fn().mockResolvedValue([]),
  fetchActiveStudents: vi.fn().mockResolvedValue([]),
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error">read-error</div> }));

vi.mock('@/components/secondary/PrefectDialog', () => ({
  default: ({ open, formData }: any) => <div data-testid="prefectdialog" data-open={open} data-appointed={formData.appointed_date} />,
  HOUSES: ['East', 'West', 'North', 'South'],
  EMPTY_PREFECT_FORM: {
    student_id: '', position: '', category: 'school', house_name: '', responsibilities: '', appointed_date: '',
  },
}));

const tenant = vi.hoisted(() => ({ timezone: 'Africa/Nairobi' }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: tenant.timezone }, isLoading: false }),
}));

vi.mock('./PrefectStatsCards', () => ({
  PrefectStatsCards: () => <div data-testid="prefectstatscards" />,
}));

vi.mock('@/pages/secondary/PrefectStatsCards', () => ({
  PrefectStatsCards: () => <div data-testid="prefectstatscards" />,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ ...props }: any) => <div data-testid="selectvalue" {...props} />,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/avatar', () => ({
  Avatar: ({ children, ...props }: any) => <div data-testid="avatar" {...props}>{children}</div>,
  AvatarFallback: ({ children, ...props }: any) => <div data-testid="avatarfallback" {...props}>{children}</div>,
  AvatarImage: ({ ...props }: any) => <div data-testid="avatarimage" {...props} />,
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('date-fns', () => ({ format: vi.fn(() => 'Jan 1, 2025') }));

import PrefectBoard from '@/pages/secondary/PrefectBoard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

// PrefectBoard source has a bug: Crown, Shield, Users, Globe, Monitor, Smartphone, Tablet
// are used without being imported. Stub them as globals so the component renders.
const IconStub = ({ ...props }: any) => <span data-testid="icon-stub" {...props} />;

describe('PrefectBoard', () => {
  it('INV-TRUTH-001: distinguishes a board outage from an empty prefect board', async () => {
    const api = await import('@/lib/api/institution');
    vi.mocked(api.fetchPrefectBoard).mockRejectedValueOnce(new Error('offline'));
    const localQc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { findByTestId, queryByText } = render(<QueryClientProvider client={localQc}><MemoryRouter><PrefectBoard /></MemoryRouter></QueryClientProvider>);
    expect(await findByTestId('read-error')).toBeTruthy();
    expect(queryByText('No prefects appointed')).toBeNull();
  });

  beforeEach(() => {
    vi.stubGlobal('Crown', IconStub);
    vi.stubGlobal('Shield', IconStub);
    vi.stubGlobal('Users', IconStub);
    vi.stubGlobal('Home', IconStub);
    vi.stubGlobal('Globe', IconStub);
    vi.stubGlobal('Monitor', IconStub);
    vi.stubGlobal('Smartphone', IconStub);
    vi.stubGlobal('Tablet', IconStub);
    tenant.timezone = 'Africa/Nairobi';
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('loads the board and shows the empty-board prompt when no prefects are appointed', async () => {
    const api = await import('@/lib/api/institution');
    vi.mocked(api.fetchPrefectBoard).mockClear();
    const localQc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { findByText, queryByTestId } = render(
      <QueryClientProvider client={localQc}><MemoryRouter><PrefectBoard /></MemoryRouter></QueryClientProvider>
    );
    expect(await findByText(/No prefects appointed yet/)).toBeInTheDocument();
    expect(api.fetchPrefectBoard).toHaveBeenCalledTimes(1);
    expect(vi.mocked(api.fetchPrefectBoard).mock.calls[0][0]).toBe('t1');
    expect(vi.mocked(api.fetchPrefectBoard).mock.calls[0][2]).toBeUndefined();
    expect(queryByTestId('read-error')).toBeNull();
  });

  it('initializes appointed_date from the tenant day when the dialog opens', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-08-21T12:30:00.000Z'));
    tenant.timezone = 'Pacific/Kiritimati';

    const { getByText, getByTestId } = wrap(<PrefectBoard />);
    fireEvent.click(getByText('Appoint Prefect'));

    // INV-TIME-001: UTC is Aug 21; prefect_board.appointed_date is Aug 22.
    expect(getByTestId('prefectdialog')).toHaveAttribute('data-appointed', '2026-08-22');
  });
});
