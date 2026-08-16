import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

const authState = vi.hoisted(() => ({ roles: [] as Array<{ role: string }> }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: authState.roles, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

const mockCanUseFeature = vi.fn();
const mockCanPerformAction = vi.fn();

vi.mock('@/hooks/useCapabilities', () => ({
  useCapabilities: () => ({
    canUseFeature: mockCanUseFeature,
    canPerformAction: mockCanPerformAction,
  }),
}));

import { FeatureGate } from '@/components/ui/FeatureGate';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('FeatureGate', () => {
  beforeEach(() => {
    mockCanUseFeature.mockReset();
    mockCanPerformAction.mockReset();
    authState.roles = [];
  });

  it('fails closed for an org admin using a permission-only gate', async () => {
    authState.roles = [{ role: 'org_admin' }];
    wrap(<FeatureGate permission="manage_system_settings" fallback={<div>permission-denied</div>}><div>restricted-settings</div></FeatureGate>);
    expect(await screen.findByText('permission-denied')).toBeTruthy();
    expect(screen.queryByText('restricted-settings')).toBeNull();
  });

  it('allows a canonically listed role through a permission-only gate', async () => {
    authState.roles = [{ role: 'owner' }];
    wrap(<FeatureGate permission="manage_system_settings" fallback={<div>permission-denied</div>}><div>owner-settings</div></FeatureGate>);
    expect(await screen.findByText('owner-settings')).toBeTruthy();
    expect(screen.queryByText('permission-denied')).toBeNull();
  });

  it('renders children when no featureKey or action (default allow)', async () => {
    wrap(
      <FeatureGate>
        <div>allowed-content</div>
      </FeatureGate>
    );
    await waitFor(() => {
      expect(screen.getByText('allowed-content')).toBeTruthy();
    });
  });

  it('renders children when featureKey is allowed', async () => {
    mockCanUseFeature.mockResolvedValue(true);
    wrap(
      <FeatureGate featureKey="student_management">
        <div>student-content</div>
      </FeatureGate>
    );
    await waitFor(() => {
      expect(screen.getByText('student-content')).toBeTruthy();
    });
  });

  it('renders fallback when featureKey is denied', async () => {
    mockCanUseFeature.mockResolvedValue(false);
    wrap(
      <FeatureGate featureKey="premium_feature" fallback={<div>no-access</div>}>
        <div>premium-content</div>
      </FeatureGate>
    );
    await waitFor(() => {
      expect(screen.getByText('no-access')).toBeTruthy();
    });
    expect(screen.queryByText('premium-content')).toBeNull();
  });

  it('renders children when action is allowed', async () => {
    mockCanPerformAction.mockReturnValue(true);
    wrap(
      <FeatureGate action="create_invoices">
        <div>invoice-content</div>
      </FeatureGate>
    );
    await waitFor(() => {
      expect(screen.getByText('invoice-content')).toBeTruthy();
    });
  });

  it('renders fallback when action is denied', async () => {
    mockCanPerformAction.mockReturnValue(false);
    wrap(
      <FeatureGate action="delete_all" fallback={<div>denied</div>}>
        <div>delete-button</div>
      </FeatureGate>
    );
    await waitFor(() => {
      expect(screen.getByText('denied')).toBeTruthy();
    });
    expect(screen.queryByText('delete-button')).toBeNull();
  });

  it('renders null fallback by default when denied', async () => {
    mockCanUseFeature.mockResolvedValue(false);
    const { container } = wrap(
      <FeatureGate featureKey="locked">
        <div>locked-content</div>
      </FeatureGate>
    );
    await waitFor(() => {
      expect(screen.queryByText('locked-content')).toBeNull();
    });
    // fallback=null means nothing extra is rendered
    expect(container).toBeTruthy();
  });

  it('shows custom loading component while checking', () => {
    mockCanUseFeature.mockReturnValue(new Promise(() => {})); // never resolves
    wrap(
      <FeatureGate featureKey="checking" loading={<div>custom-loading</div>}>
        <div>content</div>
      </FeatureGate>
    );
    expect(screen.getByText('custom-loading')).toBeTruthy();
  });
});
