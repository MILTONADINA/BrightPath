import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const {
  mockInitializeTenant,
  mockFetchCountries,
  mockToast,
  mockNavigate,
} = vi.hoisted(() => ({
  mockInitializeTenant: vi.fn(),
  mockFetchCountries: vi.fn(),
  mockToast: vi.fn(),
  mockNavigate: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', email: 'admin@test.school', full_name: 'Jane Admin' },
    roles: [],
    hasRole: () => false,
    isLoading: false,
    user: {
      id: 'u1',
      email: 'admin@test.school',
      user_metadata: { full_name: 'Jane Admin' },
    },
  }),
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/api/setup', () => ({
  setupService: {
    initializeTenant: (...args: unknown[]) => mockInitializeTenant(...args),
  },
}));

vi.mock('@/lib/api/settings', () => ({
  fetchCountries: () => mockFetchCountries(),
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

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>,
  );
};

describe('StandaloneSchool', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchCountries.mockResolvedValue([
      { id: 'KE', name: 'Kenya', currency: 'KES', timezone: 'Africa/Nairobi' },
      { id: 'NG', name: 'Nigeria', currency: 'NGN', timezone: 'Africa/Lagos' },
    ]);
    mockInitializeTenant.mockResolvedValue(undefined);
  });

  it('renders without crashing', () => {
    const { container } = wrap(<StandaloneSchool />);
    expect(container).toBeTruthy();
  });

  it('uses the backend country catalog and canonical initialization contract', async () => {
    const { getByLabelText, getAllByTestId, getByText, findByText } = wrap(<StandaloneSchool />);

    await findByText('Kenya');

    fireEvent.change(getByLabelText(/School name/i), { target: { value: "St. Mary's" } });
    fireEvent.change(getByLabelText(/Region/i), { target: { value: 'Nairobi' } });
    // 2nd Select is "Institution Level" (1st is Country).
    fireEvent.click(getAllByTestId('select-secondary')[1]);
    fireEvent.click(getByText('Continue'));

    await waitFor(() => expect(mockInitializeTenant).toHaveBeenCalledTimes(1));
    expect(mockInitializeTenant).toHaveBeenCalledWith({
      p_user_id: 'u1',
      p_school_name: "St. Mary's",
      p_country_code: 'KE',
      p_currency: 'KES',
      p_school_type: 'secondary',
      p_full_name: 'Jane Admin',
      p_email: 'admin@test.school',
      p_timezone: 'Africa/Nairobi',
      p_address: 'Nairobi',
      p_institution_level: 'secondary',
    });

    expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
  });

  it('BP-INSTITUTION-MODEL-SEMANTICS-001 the request carries the selected institution level, not only the school type', async () => {
    const { getByLabelText, getAllByTestId, getByText, findByText } = wrap(<StandaloneSchool />);
    await findByText('Kenya');
    fireEvent.change(getByLabelText(/School name/i), { target: { value: 'Level School' } });
    fireEvent.click(getAllByTestId('select-secondary')[1]);
    fireEvent.click(getByText('Continue'));

    await waitFor(() => expect(mockInitializeTenant).toHaveBeenCalledTimes(1));
    expect(mockInitializeTenant.mock.calls[0][0]).toMatchObject({
      p_school_type: 'secondary',
      p_institution_level: 'secondary',
    });
  });

  it('blocks submission until institution level is selected', async () => {
    const { getByLabelText, getByText, findByText } = wrap(<StandaloneSchool />);
    await findByText('Kenya');
    fireEvent.change(getByLabelText(/School name/i), { target: { value: 'No Level School' } });
    fireEvent.click(getByText('Continue'));

    await waitFor(() => expect(mockToast).toHaveBeenCalled());
    expect(mockInitializeTenant).not.toHaveBeenCalled();
  });

  it('fails closed when the authoritative country catalog cannot load', async () => {
    mockFetchCountries.mockRejectedValueOnce(new Error('catalog unavailable'));
    const { findByRole, getByText } = wrap(<StandaloneSchool />);

    expect(await findByRole('alert')).toHaveTextContent(/could not be loaded/i);
    expect((getByText('Continue') as HTMLButtonElement).disabled).toBe(true);
    expect(mockInitializeTenant).not.toHaveBeenCalled();
  });
});
