/**
 * US-93.2 (BP-BLUEPRINT-0488-AC-001): prototype controls stay unavailable and
 * are absent from portal navigation. The onboarding wizard no longer offers a
 * plan step or calls POST /entitlements/subscription, planService no longer
 * exports the prototype subscribe/cancel calls, and the remaining deprecated
 * helper never sends a request.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const STABLE_USER = { id: 'u1', email: 'admin@test.school', user_metadata: {} };
const STABLE_AUTH = {
  profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
  roles: [{ role: 'admin' }],
  hasRole: () => true,
  isLoading: false,
  user: STABLE_USER,
  tenantId: 't1',
  getCurrentTenantId: () => 't1',
};
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => STABLE_AUTH }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});
vi.mock('@/lib/api/auth', () => ({ fetchUserProfile: vi.fn() }));
vi.mock('@/lib/api/settings', () => ({ fetchCountryPresetById: vi.fn() }));
vi.mock('@/lib/services/rpcService', () => ({ initializeTenantForSignup: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { post: vi.fn(), get: vi.fn() } }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: vi.fn(), get: vi.fn() } }));
vi.mock('@/lib/error-utils', () => ({ getErrorMessage: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/components/onboarding/CountrySelectionStep', () => ({
  CountrySelectionStep: ({ onNext }: { onNext?: (id: string) => void }) => (
    <button data-testid="select-country" onClick={() => onNext?.('KE')}>
      country
    </button>
  ),
}));
const planStepRendered = vi.fn();
vi.mock('@/components/onboarding/PlanSelectionStep', () => ({
  PlanSelectionStep: () => {
    planStepRendered();
    return <button data-testid="select-plan">plan</button>;
  },
}));
vi.mock('@/components/auth/SetupWizardSchoolForm', () => ({
  // Stands in for the real form: the level is required, so pick one before submitting.
  SetupWizardSchoolForm: ({
    onSubmit,
    formData,
    setFormData,
  }: {
    onSubmit?: (e: unknown) => void;
    formData: Record<string, unknown>;
    setFormData: (next: Record<string, unknown>) => void;
  }) => (
    <>
      <button
        data-testid="pick-level"
        onClick={() => setFormData({ ...formData, institutionLevel: 'secondary' })}
      >
        level
      </button>
      <button data-testid="submit-school" onClick={(e) => onSubmit?.(e)}>
        submit
      </button>
    </>
  ),
}));

import { SetupWizard } from '@/components/auth/SetupWizard';
import { fetchUserProfile } from '@/lib/api/auth';
import { fetchCountryPresetById } from '@/lib/api/settings';
import { initializeTenantForSignup } from '@/lib/services/rpcService';
import { backendApi as legacyBackendApi } from '@/lib/backend-api';
import { backendApi } from '@/lib/api/backendApi';
import * as planService from '@/lib/entitlements/planService';

const wrap = (ui: ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );

const PROTOTYPE_PATHS = ['/entitlements/subscription', '/entitlements/subscription/cancel'];

function postedPaths(): string[] {
  return [...vi.mocked(legacyBackendApi.post).mock.calls, ...vi.mocked(backendApi.post).mock.calls].map(
    (call) => String(call[0]),
  );
}

describe('US-93.2 prototype controls stay unavailable (BP-BLUEPRINT-0488-AC-001)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchUserProfile).mockResolvedValue({ full_name: 'Test User' } as never);
    vi.mocked(fetchCountryPresetById).mockResolvedValue({
      currency: 'KES',
      grading_system: {},
      academic_structure: {},
    } as never);
    vi.mocked(initializeTenantForSignup).mockResolvedValue({ tenant_id: 't1', school_id: 's1' } as never);
    vi.mocked(legacyBackendApi.post).mockResolvedValue({ data: {} } as never);
  });

  it('the setup wizard shows no plan step and goes from country straight to school details', async () => {
    wrap(<SetupWizard />);
    await waitFor(() => screen.getByTestId('select-country'));
    expect(screen.getByText(/Step 1 of 2/)).toBeTruthy();
    fireEvent.click(screen.getByTestId('select-country'));
    expect(screen.getByTestId('submit-school')).toBeTruthy();
    expect(screen.queryByTestId('select-plan')).toBeNull();
    expect(planStepRendered).not.toHaveBeenCalled();
    expect(screen.queryByText(/Plan/)).toBeNull();
  });

  it('completing setup never calls the prototype subscription routes', async () => {
    wrap(<SetupWizard />);
    await waitFor(() => screen.getByTestId('select-country'));
    fireEvent.click(screen.getByTestId('select-country'));
    fireEvent.click(screen.getByTestId('pick-level'));
    fireEvent.click(screen.getByTestId('submit-school'));
    await waitFor(() => expect(initializeTenantForSignup).toHaveBeenCalled());
    await waitFor(() => expect(fetchCountryPresetById).toHaveBeenCalled());
    for (const path of PROTOTYPE_PATHS) expect(postedPaths()).not.toContain(path);
  });

  it('planService no longer exports the prototype subscribe and cancel calls', () => {
    const exported = Object.keys(planService);
    expect(exported).not.toContain('subscribeToPlan');
    expect(exported).not.toContain('cancelSubscription');
  });

  it('the deprecated subscribe helper is removed (feature 36), so no subscribe request can be sent', () => {
    expect(Object.keys(planService)).not.toContain('subscribeCurrentTenantToPlan');
    expect(backendApi.post).not.toHaveBeenCalled();
  });
});
