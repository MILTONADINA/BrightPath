import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockInvokeStandalone = vi.fn();
const mockGetSession = vi.fn();
const mockToast = vi.fn();
const mockNavigate = vi.fn();

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/services/edgeFunctionService', () => ({
  invokeOnboardingStandalone: (...args: unknown[]) => mockInvokeStandalone(...args),
}));

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: { auth: { getSession: () => mockGetSession() } },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate, useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: mockToast }) }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <input {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

// Select mock that exposes onValueChange via a button so tests can pick a value.
vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>
      <button type="button" data-testid="select-secondary" onClick={() => onValueChange('secondary')}>set-secondary</button>
      {children}
    </div>
  ),
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children }: any) => <div>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ children }: any) => <div>{children}</div>
}));

import StandaloneSchool from '@/pages/onboarding/StandaloneSchool';

// The set of keys the deployed onboarding-standalone edge function accepts
// (supabase/functions/onboarding-standalone/index.ts -> OnboardingRequest).
const ACCEPTED_KEYS = new Set([
  'school_name', 'school_type', 'country', 'curriculum',
  'admin_email', 'admin_name', 'plan_id', 'phone', 'address',
]);
const REQUIRED_KEYS = ['school_name', 'school_type', 'country', 'admin_email'];

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StandaloneSchool', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({
      data: { session: { user: { email: 'admin@test.school', user_metadata: { full_name: 'Jane Admin' } } } },
      error: null,
    });
    mockInvokeStandalone.mockResolvedValue({ success: true, tenant_id: 't-new' });
  });

  it('renders without crashing', () => {
    const { container } = wrap(<StandaloneSchool />);
    expect(container).toBeTruthy();
  });

  it('sends a payload that satisfies the edge function contract (mapped + admin identity)', async () => {
    const { getByLabelText, getAllByTestId, getByText } = wrap(<StandaloneSchool />);

    fireEvent.change(getByLabelText(/School name/i), { target: { value: "St. Mary's" } });
    fireEvent.change(getByLabelText(/Region/i), { target: { value: 'Nairobi' } });
    // 2nd Select is "Institution Level" (1st is Country).
    fireEvent.click(getAllByTestId('select-secondary')[1]);
    fireEvent.click(getByText('Continue'));

    await waitFor(() => expect(mockInvokeStandalone).toHaveBeenCalledTimes(1));

    const payload = mockInvokeStandalone.mock.calls[0][0] as Record<string, unknown>;

    // Every outgoing key must be accepted by the function (no silent drift).
    for (const key of Object.keys(payload)) {
      expect(ACCEPTED_KEYS.has(key)).toBe(true);
    }
    // All required fields present.
    for (const key of REQUIRED_KEYS) {
      expect(payload[key]).toBeTruthy();
    }
    // Level -> school_type mapping (secondary -> secondary) and admin identity.
    expect(payload.school_type).toBe('secondary');
    expect(payload.country).toBe('KE');
    expect(payload.admin_email).toBe('admin@test.school');
    expect(payload.admin_name).toBe('Jane Admin');
    expect(payload.address).toBe('Nairobi');
    // Legacy drifted keys must NOT be sent.
    expect(payload.country_code).toBeUndefined();
    expect(payload.institution_level).toBeUndefined();
    expect(payload.deputy_email).toBeUndefined();

    expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
  });

  it('blocks submission until institution level is selected', async () => {
    const { getByLabelText, getByText } = wrap(<StandaloneSchool />);
    fireEvent.change(getByLabelText(/School name/i), { target: { value: 'No Level School' } });
    fireEvent.click(getByText('Continue'));

    await waitFor(() => expect(mockToast).toHaveBeenCalled());
    expect(mockInvokeStandalone).not.toHaveBeenCalled();
  });

  it('does not invoke provisioning when getSession resolves an error', async () => {
    mockGetSession.mockResolvedValueOnce({
      data: { session: null }, error: new Error('session unavailable'),
    });
    const { getByLabelText, getAllByTestId, getByText } = wrap(<StandaloneSchool />);
    fireEvent.change(getByLabelText(/School name/i), { target: { value: 'Safe School' } });
    fireEvent.click(getAllByTestId('select-secondary')[1]);
    fireEvent.click(getByText('Continue'));

    await waitFor(() => expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Setup Failed', variant: 'destructive',
    })));
    expect(mockInvokeStandalone).not.toHaveBeenCalled();
  });
});
