import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Stable references so SetupWizard's useEffect([user]) runs once instead of
// re-firing every render (a fresh object literal per call OOM-loops the test).
const STABLE_USER = { id: 'u1', email: 'admin@test.school', user_metadata: {} };
const STABLE_AUTH = {
  profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
  roles: [{ role: 'admin' }],
  hasRole: () => true,
  isLoading: false,
  user: STABLE_USER,
  tenantId: 't1', getCurrentTenantId: () => 't1',
};
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => STABLE_AUTH }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/api/auth', () => ({
  fetchUserProfile: vi.fn()
}));

vi.mock('@/lib/api/settings', () => ({
  fetchCountryPresetById: vi.fn()
}));

vi.mock('@/lib/services/rpcService', () => ({
  initializeTenantForSignup: vi.fn()
}));


vi.mock('@/lib/backend-api', () => ({
  backendApi: { post: vi.fn() }
}));

vi.mock('@/lib/error-utils', () => ({
  getErrorMessage: vi.fn()
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/onboarding/CountrySelectionStep', () => ({
  CountrySelectionStep: ({ onNext }: any) => (
    <button data-testid="select-country" onClick={() => onNext?.('KE')}>country</button>
  )
}));

vi.mock('@/components/auth/SetupWizardSchoolForm', () => ({
  SetupWizardSchoolForm: ({ onSubmit, setFormData }: any) => (
    <>
      <button
        data-testid="pick-level"
        onClick={() => setFormData((prev: any) => ({ ...prev, institutionLevel: 'junior-secondary' }))}
      >
        level
      </button>
      <button
        data-testid="submit-school"
        onClick={(e) => onSubmit?.(e)}
      >
        submit
      </button>
    </>
  )
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { SetupWizard } from '@/components/auth/SetupWizard';
import { fetchUserProfile } from '@/lib/api/auth';
import { fetchCountryPresetById } from '@/lib/api/settings';
import { initializeTenantForSignup } from '@/lib/services/rpcService';
import { backendApi } from '@/lib/backend-api';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SetupWizard', () => {
  it('opens on step 1 (Country), loads the signed-in profile by user id and posts nothing yet', async () => {
    vi.mocked(fetchUserProfile).mockClear();
    vi.mocked(backendApi.post).mockClear();
    vi.mocked(fetchUserProfile).mockResolvedValue({ full_name: 'Test User' } as never);
    const { getByText, getByTestId, queryByTestId } = wrap(<SetupWizard />);
    expect(getByText('Complete Your Setup')).toBeTruthy();
    expect(getByText(/Step 1 of 2 -\s*Country/)).toBeTruthy();
    expect(getByTestId('select-country')).toBeTruthy();
    expect(queryByTestId('submit-school')).toBeNull();
    await waitFor(() => expect(fetchUserProfile).toHaveBeenCalledWith('u1'));
    expect(backendApi.post).not.toHaveBeenCalled();
  });

  it('posts grade-scale bands WITHOUT client-supplied tenant_id/school_id (backend derives tenant from JWT)', async () => {
    vi.mocked(fetchUserProfile).mockResolvedValue({ full_name: 'Test User' } as never);
    vi.mocked(fetchCountryPresetById).mockResolvedValue({
      currency: 'KES',
      grading_system: { gradeScales: [{ grade: 'A', min: 80, max: 100, points: 4 }] },
      academic_structure: {},
    } as never);
    vi.mocked(initializeTenantForSignup).mockResolvedValue({
      tenant_id: 't1',
      school_id: 's1',
    } as never);
    vi.mocked(backendApi.post).mockResolvedValue({ data: {} } as any);

    const { getByTestId } = wrap(<SetupWizard />);

    // Advance through the wizard steps to reach the school form.
    await waitFor(() => getByTestId('select-country'));
    fireEvent.click(getByTestId('select-country'));
    fireEvent.click(getByTestId('pick-level'));
    fireEvent.click(getByTestId('submit-school'));

    await waitFor(() => {
      expect(vi.mocked(backendApi.post)).toHaveBeenCalledWith(
        '/grade-scale-settings',
        expect.objectContaining({ grade: 'A', min_score: 80, max_score: 100, points: 4 })
      );
    });

    const gradeScaleCall = vi
      .mocked(backendApi.post)
      .mock.calls.find((c) => c[0] === '/grade-scale-settings');
    expect(gradeScaleCall).toBeDefined();
    const body = gradeScaleCall![1] as Record<string, unknown>;
    // Root-cause assertion: server-derived identifiers must NOT be sent —
    // GradeScaleBandDto omits them and forbidNonWhitelisted would 400 the request.
    expect(body).not.toHaveProperty('tenant_id');
    expect(body).not.toHaveProperty('school_id');
  });

  it('completes setup without requesting a plan, free plan or trial (feature 36 FR-009/FR-012)', async () => {
    vi.mocked(fetchUserProfile).mockResolvedValue({ full_name: 'Test User' } as never);
    vi.mocked(fetchCountryPresetById).mockResolvedValue({
      currency: 'KES',
      grading_system: {},
      academic_structure: {},
    } as never);
    vi.mocked(initializeTenantForSignup).mockResolvedValue({
      tenant_id: 't1',
      school_id: 's1',
    } as never);
    vi.mocked(backendApi.post).mockClear();

    const { getByTestId, queryByTestId } = wrap(<SetupWizard />);

    await waitFor(() => getByTestId('select-country'));
    fireEvent.click(getByTestId('select-country'));
    // No plan step exists: the school form follows the country directly.
    expect(queryByTestId('select-plan')).toBeNull();
    fireEvent.click(getByTestId('pick-level'));
    fireEvent.click(getByTestId('submit-school'));

    await waitFor(() => expect(initializeTenantForSignup).toHaveBeenCalled());
    const entitlementPosts = vi
      .mocked(backendApi.post)
      .mock.calls.filter((c) => String(c[0]).startsWith('/entitlements'));
    expect(entitlementPosts).toHaveLength(0);
  });

  it('BP-INSTITUTION-MODEL-SEMANTICS-001 sends the selected institution level and refuses setup without one', async () => {
    vi.mocked(fetchUserProfile).mockResolvedValue({ full_name: 'Test User' } as never);
    vi.mocked(fetchCountryPresetById).mockResolvedValue({
      currency: 'KES',
      grading_system: {},
      academic_structure: {},
    } as never);
    vi.mocked(initializeTenantForSignup).mockClear();
    vi.mocked(initializeTenantForSignup).mockResolvedValue({ tenant_id: 't1' } as never);

    const { getByTestId } = wrap(<SetupWizard />);
    await waitFor(() => getByTestId('select-country'));
    fireEvent.click(getByTestId('select-country'));

    // No level chosen: nothing is created (schools.level would be null).
    fireEvent.click(getByTestId('submit-school'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(initializeTenantForSignup).not.toHaveBeenCalled();

    fireEvent.click(getByTestId('pick-level'));
    fireEvent.click(getByTestId('submit-school'));
    await waitFor(() => expect(initializeTenantForSignup).toHaveBeenCalledTimes(1));
    expect(vi.mocked(initializeTenantForSignup).mock.calls[0][0]).toMatchObject({
      institutionLevel: 'junior-secondary',
    });
  });
});
