import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

// Hoisted so the mock factory (which runs before the file body) can read it,
// and so each test can drive the REAL page through different hook results.
const platform = vi.hoisted(() => ({
  settings: { data: undefined as Record<string, boolean> | undefined, isLoading: false, error: null as unknown },
  save: { mutate: (..._a: any[]) => {}, isPending: false },
  counts: { data: { primary: 10, secondary: 5, tertiary: 2, tvet: 1 } as Record<string, number> | undefined, isError: false },
}));

vi.mock('@/hooks/usePlatformSettings', () => ({
  usePlatformSettingsValue: () => platform.settings,
  useSavePlatformSettingsValue: () => platform.save,
  useTenantCountsByLevel: () => platform.counts,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

// The real Switch is used deliberately: a stub that drops `onCheckedChange`
// would silently make every toggle assertion below unfalsifiable.

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

import InstitutionLevelManager from '@/pages/platform/InstitutionLevelManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const LEVELS = ['Primary Schools', 'Secondary Schools', 'Tertiary / University', 'TVET Institutions'];

beforeEach(() => {
  platform.settings = { data: undefined, isLoading: false, error: null };
  platform.save = { mutate: vi.fn(), isPending: false };
  platform.counts = { data: { primary: 10, secondary: 5, tertiary: 2, tvet: 1 }, isError: false };
});

describe('InstitutionLevelManager', () => {
  it('renders the real page inside the dashboard layout', () => {
    const { getByTestId } = wrap(<InstitutionLevelManager />);
    expect(getByTestId('dashboardlayout')).toBeTruthy();
    expect(screen.getByText('Institution Levels')).toBeTruthy();
    // INV-TRUTH-003: with no server-stated enforcement the subtitle must not
    // claim the switches control signup availability (nothing reads the key).
    expect(screen.getByText('Recorded platform preference — signup forms are not gated by these switches yet')).toBeTruthy();
    expect(screen.queryByText('Control which institution types are available for new signups')).toBeNull();
  });

  it('renders one row per institution level with its active tenant count', () => {
    wrap(<InstitutionLevelManager />);
    for (const name of LEVELS) expect(screen.getByText(name)).toBeTruthy();
    expect(screen.getByText('10 active')).toBeTruthy();
    expect(screen.getByText('5 active')).toBeTruthy();
    expect(screen.getByText('2 active')).toBeTruthy();
    expect(screen.getByText('1 active')).toBeTruthy();
    expect(screen.getAllByRole('switch')).toHaveLength(LEVELS.length);
  });

  it('defaults every level to Live when no setting is stored', () => {
    wrap(<InstitutionLevelManager />);
    expect(screen.getAllByText('Live')).toHaveLength(LEVELS.length);
    expect(screen.queryByText('Disabled')).toBeNull();
  });

  it('reflects a stored setting that disables one level', () => {
    platform.settings = { data: { primary: true, secondary: false, tertiary: true, tvet: true }, isLoading: false, error: null };
    wrap(<InstitutionLevelManager />);
    const row = screen.getByText('Secondary Schools').closest('div')!.parentElement!.parentElement!;
    expect(within(row as HTMLElement).getByText('Disabled')).toBeTruthy();
    expect(screen.getAllByText('Live')).toHaveLength(LEVELS.length - 1);
    expect((screen.getAllByRole('switch')[1] as HTMLInputElement).checked).toBe(false);
  });

  it('hides the count badges when the tenant-count query errors', () => {
    platform.counts = { data: undefined, isError: true };
    wrap(<InstitutionLevelManager />);
    expect(screen.queryByText('10 active')).toBeNull();
    expect(screen.queryByText('0 active')).toBeNull();
    // The levels themselves still render — a failed count is not a page failure.
    for (const name of LEVELS) expect(screen.getByText(name)).toBeTruthy();
  });

  it('saves the whole settings map when a level is toggled off', () => {
    wrap(<InstitutionLevelManager />);
    fireEvent.click(screen.getAllByRole('switch')[0]);
    expect(platform.save.mutate).toHaveBeenCalledTimes(1);
    const [payload] = (platform.save.mutate as any).mock.calls[0];
    expect(payload.key).toBe('institution_levels_enabled');
    expect(payload.value).toEqual({ primary: false, secondary: true, tertiary: true, tvet: true });
  });

  it('disables the switches while a save is in flight', () => {
    platform.save = { mutate: vi.fn(), isPending: true };
    wrap(<InstitutionLevelManager />);
    for (const sw of screen.getAllByRole('switch')) {
      expect((sw as HTMLInputElement).disabled).toBe(true);
    }
  });

  it('shows the loading shell instead of the level list', () => {
    platform.settings = { data: undefined, isLoading: true, error: null };
    wrap(<InstitutionLevelManager />);
    expect(screen.getByTestId('dashboardlayout')).toBeTruthy();
    expect(screen.queryByText('Institution Levels')).toBeNull();
  });

  it('renders the error state when the settings query fails', () => {
    platform.settings = { data: undefined, isLoading: false, error: new Error('boom') };
    wrap(<InstitutionLevelManager />);
    expect(screen.getByTestId('errorstate')).toBeTruthy();
    expect(screen.queryByText('Institution Levels')).toBeNull();
  });
});
