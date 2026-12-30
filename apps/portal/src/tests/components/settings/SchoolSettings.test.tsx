import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
    useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1', full_name: 'Test User' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

const updateSchool = vi.fn();
vi.mock('@/lib/api/settings', () => ({
  updateSchool: (...args: unknown[]) => updateSchool(...args),
}));

// School profile hook — drives hydration. Overridden per-test.
const useSchoolProfileMock = vi.fn();
vi.mock('@/hooks/useAdmin', () => ({
  useSchoolProfile: (...args: unknown[]) => useSchoolProfileMock(...args),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => (
    <div data-testid="card" {...props}>
      {children}
    </div>
  ),
  CardContent: ({ children, ...props }: any) => (
    <div data-testid="cardcontent" {...props}>
      {children}
    </div>
  ),
  CardHeader: ({ children, ...props }: any) => (
    <div data-testid="cardheader" {...props}>
      {children}
    </div>
  ),
  CardTitle: ({ children, ...props }: any) => (
    <div data-testid="cardtitle" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} {...props}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, value, ...props }: any) => (
    <input data-testid="input" value={value} readOnly {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => (
    <div data-testid="label" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, value, ...props }: any) => (
    <textarea data-testid="textarea" value={value} readOnly {...props} />
  ),
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ children, ...props }: any) => (
    <div data-testid="switch" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: ({ children, ...props }: any) => (
    <div data-testid="separator" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/settings/SchoolCommunicationSettingsCard', () => ({
  SchoolCommunicationSettingsCard: (props: any) => (
    <div data-testid="SchoolCommunicationSettingsCard">
      {props.children || 'SchoolCommunicationSettingsCard'}
    </div>
  ),
}));

import { SchoolSettings } from '@/components/settings/SchoolSettings';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('SchoolSettings', () => {
  beforeEach(() => {
    updateSchool.mockReset();
    useSchoolProfileMock.mockReset();
  });

  it('renders the School Information, Academic and System sections when the profile read settles without error', () => {
    useSchoolProfileMock.mockReturnValue({ data: undefined, isLoading: false });
    wrap(<SchoolSettings />);
    expect(screen.getByText('School Information')).toBeInTheDocument();
    expect(screen.getByText('Academic Settings')).toBeInTheDocument();
    expect(screen.getByText('System Settings')).toBeInTheDocument();
    expect(screen.queryByText('School settings unavailable')).toBeNull();
  });

  it('does NOT seed the form with placeholder values before the real school loads', () => {
    useSchoolProfileMock.mockReturnValue({ data: undefined, isLoading: true });
    wrap(<SchoolSettings />);
    const schoolNameInput = document.getElementById('schoolName') as HTMLInputElement;
    expect(schoolNameInput.value).toBe('');
    // No "Green Valley Academy" placeholder leaks into the editable state.
    expect(document.body.innerHTML).not.toContain('Green Valley Academy');
  });

  it('disables Save while the school profile is loading', () => {
    useSchoolProfileMock.mockReturnValue({ data: undefined, isLoading: true });
    wrap(<SchoolSettings />);
    const saveBtn = screen.getByText('Loading…').closest('button') as HTMLButtonElement;
    expect(saveBtn).toBeDisabled();
  });

  it('renders a read failure instead of an editable blank school', () => {
    useSchoolProfileMock.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('offline'),
      refetch: vi.fn(),
    });
    wrap(<SchoolSettings />);
    expect(screen.getByText('School settings unavailable')).toBeTruthy();
    expect(screen.queryByText('Save Settings')).toBeNull();
    expect(updateSchool).not.toHaveBeenCalled();
  });

  it('hydrates the School Information fields from the real organization', async () => {
    useSchoolProfileMock.mockReturnValue({
      data: {
        id: 's1',
        name: 'Real School',
        type: 'Primary',
        address: '1 Real St',
        phone: '+254700000000',
        email: 'real@school.edu',
        website: 'real.edu',
      },
      isLoading: false,
    });
    wrap(<SchoolSettings />);
    await waitFor(() => {
      expect((document.getElementById('schoolName') as HTMLInputElement).value).toBe('Real School');
    });
    expect((document.getElementById('schoolType') as HTMLInputElement).value).toBe('Primary');
    expect((document.getElementById('email') as HTMLInputElement).value).toBe('real@school.edu');
  });

  it('saves the hydrated real values (not placeholders) on Save', async () => {
    useSchoolProfileMock.mockReturnValue({
      data: {
        id: 's1',
        name: 'Real School',
        type: 'Primary',
        address: '1 Real St',
        phone: '+254700000000',
        email: 'real@school.edu',
        website: 'real.edu',
      },
      isLoading: false,
    });
    wrap(<SchoolSettings />);
    await waitFor(() => {
      expect((document.getElementById('schoolName') as HTMLInputElement).value).toBe('Real School');
    });
    screen.getByText('Save Settings').closest('button')!.click();
    await waitFor(() => expect(updateSchool).toHaveBeenCalled());
    expect(updateSchool).toHaveBeenCalledWith(
      's1',
      expect.objectContaining({ name: 'Real School', type: 'Primary' })
    );
  });

  it('omits blank optional strings (esp. email) so the @IsEmail DTO does not 400', async () => {
    // Organization with no email/website/phone/address on file — these must NOT
    // be sent as "" (backend @IsEmail rejects an empty string under the global
    // whitelist+forbidNonWhitelisted pipe).
    useSchoolProfileMock.mockReturnValue({
      data: {
        id: 's1',
        name: 'Real School',
        type: 'Primary',
        address: '',
        phone: '',
        email: '',
        website: '',
      },
      isLoading: false,
    });
    wrap(<SchoolSettings />);
    await waitFor(() => {
      expect((document.getElementById('schoolName') as HTMLInputElement).value).toBe('Real School');
    });
    screen.getByText('Save Settings').closest('button')!.click();
    await waitFor(() => expect(updateSchool).toHaveBeenCalled());
    const body = updateSchool.mock.calls[0][1] as Record<string, unknown>;
    expect(body.name).toBe('Real School');
    expect(body.type).toBe('Primary');
    // preferences are always sent (nested); blank optional strings are not.
    expect(body).toHaveProperty('preferences');
    expect(body.preferences).not.toHaveProperty('academic_year');
    expect(body.preferences).not.toHaveProperty('terms_per_year');
    expect((document.getElementById('academicYear') as HTMLInputElement).value).toBe('');
    expect(body).not.toHaveProperty('email');
    expect(body).not.toHaveProperty('website');
    expect(body).not.toHaveProperty('phone');
    expect(body).not.toHaveProperty('address');
  });

  it('hydrates and persists Academic/System/Communication preferences (no silent data loss)', async () => {
    useSchoolProfileMock.mockReturnValue({
      data: {
        id: 's1',
        name: 'Real School',
        type: 'Primary',
        preferences: {
          academic_year: '2030/2031',
          terms_per_year: 4,
          allow_online_payments: false,
          require_email_verification: false,
          enable_whatsapp: true,
        },
      },
      isLoading: false,
    });
    wrap(<SchoolSettings />);
    // Persisted preference round-trips into the visible Academic control.
    await waitFor(() => {
      expect((document.getElementById('academicYear') as HTMLInputElement).value).toBe('2030/2031');
    });
    screen.getByText('Save Settings').closest('button')!.click();
    await waitFor(() => expect(updateSchool).toHaveBeenCalled());
    const body = updateSchool.mock.calls[0][1] as Record<string, unknown>;
    // Save must carry the preferences forward, not drop them while toasting success.
    expect(body.preferences).toMatchObject({
      academic_year: '2030/2031',
      terms_per_year: 4,
      allow_online_payments: false,
      require_email_verification: false,
      enable_whatsapp: true,
    });
  });
});
