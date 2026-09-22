import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  toast: vi.fn(),
  fetchCountries: vi.fn(),
  initializeGroupTenant: vi.fn(),
  auth: {
    user: {
      id: 'user-1',
      email: 'owner@example.test',
      user_metadata: { full_name: 'Signed Owner' },
    },
    profile: null as null | { email?: string; full_name?: string },
  },
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => mocks.auth }));
vi.mock('@/lib/api/settings', () => ({
  fetchCountries: () => mocks.fetchCountries(),
}));
vi.mock('@/lib/api/setup', () => ({
  setupService: {
    initializeGroupTenant: (...args: unknown[]) =>
      mocks.initializeGroupTenant(...args),
  },
}));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mocks.navigate };
});
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mocks.toast }),
}));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn() },
}));
vi.mock('@/components/ui/button', () => ({
  Button: ({
    children,
    sx: _sx,
    ...props
  }: React.ButtonHTMLAttributes<HTMLButtonElement> & { sx?: unknown }) => (
    <button {...props}>{children}</button>
  ),
}));
vi.mock('@/components/ui/input', () => ({
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <input {...props} />
  ),
}));
vi.mock('@/components/ui/label', () => ({
  Label: (props: React.LabelHTMLAttributes<HTMLLabelElement>) => (
    <label {...props} />
  ),
}));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  CardContent: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  CardDescription: ({ children }: React.PropsWithChildren) => (
    <div>{children}</div>
  ),
  CardHeader: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  CardTitle: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
}));
vi.mock('@/components/ui/select', () => ({
  Select: ({
    children,
    value,
    onValueChange,
  }: React.PropsWithChildren<{
    value: string;
    onValueChange: (value: string) => void;
  }>) => (
    <select
      aria-label="country-select"
      value={value}
      onChange={(event) => onValueChange(event.target.value)}
    >
      {children}
    </select>
  ),
  SelectContent: ({ children }: React.PropsWithChildren) => <>{children}</>,
  SelectItem: ({
    children,
    value,
  }: React.PropsWithChildren<{ value: string }>) => (
    <option value={value}>{children}</option>
  ),
  SelectTrigger: ({ children }: React.PropsWithChildren) => <>{children}</>,
  SelectValue: () => null,
}));

import GroupOrganization from '@/pages/onboarding/GroupOrganization';

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <GroupOrganization />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('GroupOrganization', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.user = {
      id: 'user-1',
      email: 'owner@example.test',
      user_metadata: { full_name: 'Signed Owner' },
    };
    mocks.auth.profile = null;
    mocks.fetchCountries.mockResolvedValue([
      { id: 'NG', name: 'Nigeria', currency: 'NGN', timezone: 'Africa/Lagos' },
      { id: 'KE', name: 'Kenya', currency: 'KES', timezone: 'Africa/Nairobi' },
    ]);
    mocks.initializeGroupTenant.mockResolvedValue({
      success: true,
      tenant_id: 'tenant-1',
      organization_id: '11111111-1111-4111-8111-111111111111',
    });
  });

  it('uses the backend country catalog and its currency', async () => {
    renderPage();
    await screen.findByRole('option', { name: 'Nigeria' });
    fireEvent.change(screen.getByLabelText('country-select'), {
      target: { value: 'NG' },
    });
    expect(screen.getByLabelText('Currency')).toHaveValue('NGN');
    expect(screen.queryByText('Ugandan Shilling')).not.toBeInTheDocument();
  });

  it('initializes the canonical group root and navigates with its returned ID', async () => {
    renderPage();
    await screen.findByRole('option', { name: 'Nigeria' });
    fireEvent.change(screen.getByLabelText(/Organization name/i), {
      target: { value: '  Pan African Schools  ' },
    });
    fireEvent.change(screen.getByLabelText(/Billing email/i), {
      target: { value: 'billing@example.test' },
    });
    fireEvent.change(screen.getByLabelText(/Billing Phone/i), {
      target: { value: '+2347000000000' },
    });
    fireEvent.change(screen.getByLabelText(/Head office region/i), {
      target: { value: ' Lagos ' },
    });
    fireEvent.change(screen.getByLabelText('country-select'), {
      target: { value: 'NG' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Continue to Add Schools/i }),
    );

    await waitFor(() =>
      expect(mocks.initializeGroupTenant).toHaveBeenCalledWith({
        p_user_id: 'user-1',
        p_organization_name: 'Pan African Schools',
        p_country_code: 'NG',
        p_currency: 'NGN',
        p_full_name: 'Signed Owner',
        p_email: 'billing@example.test',
        p_timezone: 'Africa/Lagos',
        p_phone: '+2347000000000',
        p_region: 'Lagos',
      }),
    );
    expect(mocks.navigate).toHaveBeenCalledWith(
      '/onboarding/group/schools?org_id=11111111-1111-4111-8111-111111111111',
    );
  });

  it('fails closed when the country catalog cannot load', async () => {
    mocks.fetchCountries.mockRejectedValueOnce(new Error('catalog offline'));
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /could not be loaded/i,
    );
    expect(
      screen.getByRole('button', { name: /Continue to Add Schools/i }),
    ).toBeDisabled();
    expect(mocks.initializeGroupTenant).not.toHaveBeenCalled();
  });
});
