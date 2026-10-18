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

vi.mock('@/lib/entitlements/planService', () => ({
  subscribeToPlan: vi.fn(),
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

vi.mock('@/components/onboarding/PlanSelectionStep', () => ({
  PlanSelectionStep: ({ onNext }: any) => (
    <button data-testid="select-plan" onClick={() => onNext?.('pro')}>plan</button>
  )
}));

vi.mock('@/components/auth/SetupWizardSchoolForm', () => ({
  SetupWizardSchoolForm: ({ onSubmit }: any) => (
    <button
      data-testid="submit-school"
      onClick={(e) => onSubmit?.(e)}
    >
      submit
    </button>
  )
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { SetupWizard } from '@/components/auth/SetupWizard';
import { fetchUserProfile } from '@/lib/api/auth';
import { fetchCountryPresetById } from '@/lib/api/settings';
import { initializeTenantForSignup } from '@/lib/services/rpcService';
import { subscribeToPlan } from '@/lib/entitlements/planService';
import { backendApi } from '@/lib/backend-api';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SetupWizard', () => {
  it('renders SetupWizard without crashing', () => {
    const { container } = wrap(<SetupWizard />);
    expect(container).toBeTruthy();
  });

  it('posts grade-scale bands WITHOUT client-supplied tenant_id/school_id (backend derives tenant from JWT)', async () => {
    vi.mocked(fetchUserProfile).mockResolvedValue({ full_name: 'Test User' } as any);
    vi.mocked(fetchCountryPresetById).mockResolvedValue({
      currency: 'KES',
      grading_system: { gradeScales: [{ grade: 'A', min: 80, max: 100, points: 4 }] },
      academic_structure: {},
    } as any);
    vi.mocked(initializeTenantForSignup).mockResolvedValue({
      tenant_id: 't1',
      school_id: 's1',
    } as any);
    vi.mocked(backendApi.post).mockResolvedValue({ data: {} } as any);

    const { getByTestId } = wrap(<SetupWizard />);

    // Advance through the wizard steps to reach the school form.
    await waitFor(() => getByTestId('select-country'));
    fireEvent.click(getByTestId('select-country'));
    fireEvent.click(getByTestId('select-plan'));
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

  it('persists the selected plan after tenant initialization', async () => {
    vi.mocked(fetchUserProfile).mockResolvedValue({ full_name: 'Test User' } as any);
    vi.mocked(fetchCountryPresetById).mockResolvedValue({
      currency: 'KES',
      grading_system: {},
      academic_structure: {},
    } as any);
    vi.mocked(initializeTenantForSignup).mockResolvedValue({
      tenant_id: 't1',
      school_id: 's1',
    } as any);
    vi.mocked(subscribeToPlan).mockResolvedValue({ status: 'trial' } as any);

    const { getByTestId } = wrap(<SetupWizard />);

    await waitFor(() => getByTestId('select-country'));
    fireEvent.click(getByTestId('select-country'));
    fireEvent.click(getByTestId('select-plan'));
    fireEvent.click(getByTestId('submit-school'));

    await waitFor(() => {
      expect(subscribeToPlan).toHaveBeenCalledWith('t1', 'pro', true);
    });
  });
});
