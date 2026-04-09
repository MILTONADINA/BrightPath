import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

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
  backendApi: vi.fn()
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
  CountrySelectionStep: ({ children, ...props }: any) => <div data-testid="countryselectionstep" {...props}>{children}</div>
}));

vi.mock('@/components/onboarding/PlanSelectionStep', () => ({
  PlanSelectionStep: ({ children, ...props }: any) => <div data-testid="planselectionstep" {...props}>{children}</div>
}));

vi.mock('@/components/auth/SetupWizardSchoolForm', () => ({
  SetupWizardSchoolForm: (props: any) => <div data-testid="SetupWizardSchoolForm">{props.children || 'SetupWizardSchoolForm'}</div>
}));

import { SetupWizard } from '@/components/auth/SetupWizard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SetupWizard', () => {
  it('renders SetupWizard without crashing', () => {
    const { container } = wrap(<SetupWizard />);
    expect(container).toBeTruthy();
  });
});
