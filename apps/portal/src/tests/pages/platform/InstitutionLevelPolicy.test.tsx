/**
 * INV-TRUTH-003 — the Institution Levels console must not assert an effect it
 * does not produce.
 *
 * Nothing on any signup / tenant-creation path reads `institution_levels_enabled`
 * (the onboarding forms are public routes with hardcoded level lists, and
 * `GET /platform/settings/:key` is PLATFORM_ADMIN-only), so the page must:
 *   - say plainly that the switches are a recorded preference, not a gate,
 *   - never toast "New tenants cannot select X",
 *   - and only claim gating when the SERVER states `enforcement.signup === true`.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const toasts = vi.hoisted(() => ({ toast: vi.fn() }));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: toasts.toast }) }));

const platform = vi.hoisted(() => ({
  settings: { data: undefined as unknown, isLoading: false, error: null as unknown },
  // mutate immediately reports success so the real onSuccess toast runs.
  save: { mutate: vi.fn((_vars: any, opts?: any) => opts?.onSuccess?.()), isPending: false },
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

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

import InstitutionLevelManager from '@/pages/platform/InstitutionLevelManager';
import {
  buildInstitutionLevelSavePayload,
  describeInstitutionLevelToggle,
  parseInstitutionLevelsSetting,
} from '@/pages/platform/institution-level-policy';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  toasts.toast = vi.fn();
  platform.settings = { data: undefined, isLoading: false, error: null };
  platform.save = { mutate: vi.fn((_vars: any, opts?: any) => opts?.onSuccess?.()), isPending: false };
  platform.counts = { data: { primary: 10, secondary: 5, tertiary: 2, tvet: 1 }, isError: false };
});

describe('InstitutionLevelManager — enforcement honesty (INV-TRUTH-003)', () => {
  it('warns that the switches are a recorded preference, not a signup gate', () => {
    wrap(<InstitutionLevelManager />);

    const notice = screen.getByTestId('institution-levels-not-enforced');
    expect(notice.textContent).toMatch(/not enforced at signup/i);
    expect(notice.textContent).toMatch(/still\s+offer every level/i);
  });

  it('never claims new tenants cannot select a level it does not actually gate', () => {
    wrap(<InstitutionLevelManager />);

    fireEvent.click(screen.getAllByRole('switch')[3]); // TVET
    expect(platform.save.mutate).toHaveBeenCalledTimes(1);
    expect(toasts.toast).toHaveBeenCalledTimes(1);

    const [{ title, description }] = (toasts.toast as any).mock.calls[0];
    expect(description).not.toMatch(/cannot select/i);
    expect(title).toMatch(/recorded as disabled/i);
    expect(description).toMatch(/not gated by this setting yet/i);
    expect(description).toMatch(/can still select/i);
  });

  it('claims the gate only when the server states enforcement.signup', () => {
    platform.settings = {
      data: { levels: { primary: true, secondary: true, tertiary: true, tvet: true }, enforcement: { signup: true } },
      isLoading: false,
      error: null,
    };
    wrap(<InstitutionLevelManager />);

    expect(screen.queryByTestId('institution-levels-not-enforced')).toBeNull();

    fireEvent.click(screen.getAllByRole('switch')[3]);
    const [{ description }] = (toasts.toast as any).mock.calls[0];
    expect(description).toMatch(/cannot select TVET Institutions/i);
  });

  it('reads level flags out of the server envelope shape', () => {
    platform.settings = {
      data: { levels: { primary: true, secondary: true, tertiary: true, tvet: false }, enforcement: { signup: true } },
      isLoading: false,
      error: null,
    };
    wrap(<InstitutionLevelManager />);

    expect(screen.getByText('Disabled')).toBeTruthy();
    expect(screen.getAllByText('Live')).toHaveLength(3);
    expect((screen.getAllByRole('switch')[3] as HTMLInputElement).checked).toBe(false);
  });

  it('preserves the server enforcement block when persisting a toggle', () => {
    platform.settings = {
      data: { levels: { primary: true, secondary: true, tertiary: true, tvet: true }, enforcement: { signup: true, notes: ['gate live'] } },
      isLoading: false,
      error: null,
    };
    wrap(<InstitutionLevelManager />);

    fireEvent.click(screen.getAllByRole('switch')[3]);
    const [payload] = (platform.save.mutate as any).mock.calls[0];
    expect(payload.value).toEqual({
      levels: { primary: true, secondary: true, tertiary: true, tvet: false },
      enforcement: { signup: true, notes: ['gate live'] },
    });
  });
});

describe('institution-level-policy helpers', () => {
  it('treats a legacy flat map as NOT enforced', () => {
    const policy = parseInstitutionLevelsSetting({ primary: true, tvet: false });
    expect(policy.signupEnforced).toBe(false);
    expect(policy.levels.tvet).toBe(false);
    expect(policy.levels.secondary).toBe(true); // missing keys default to enabled
  });

  it('treats an envelope without enforcement.signup as NOT enforced', () => {
    expect(parseInstitutionLevelsSetting({ levels: { tvet: false } }).signupEnforced).toBe(false);
    expect(parseInstitutionLevelsSetting({ levels: { tvet: false }, enforcement: {} }).signupEnforced).toBe(false);
    expect(parseInstitutionLevelsSetting({ levels: { tvet: false }, enforcement: { signup: true } }).signupEnforced).toBe(true);
  });

  it('keeps a flat stored value flat when saving', () => {
    expect(buildInstitutionLevelSavePayload(undefined, 'primary', false)).toEqual({
      primary: false, secondary: true, tertiary: true, tvet: true,
    });
  });

  it('describes the outcome truthfully in both enforcement states', () => {
    expect(describeInstitutionLevelToggle('TVET Institutions', false, false).description)
      .not.toMatch(/cannot select/i);
    expect(describeInstitutionLevelToggle('TVET Institutions', false, true).description)
      .toMatch(/cannot select/i);
  });
});
