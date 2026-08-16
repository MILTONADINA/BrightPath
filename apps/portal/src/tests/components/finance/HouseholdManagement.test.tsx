import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

const mockCreateHousehold = vi.fn();
const mockHouseholds = [
  {
    id: 'hh-1',
    name: 'The Kamau Family',
    primary_contact_phone: '+254700000001',
    primary_contact_email: 'kamau@example.com',
    address: '123 Main St, Nairobi',
  },
  {
    id: 'hh-2',
    name: 'The Wanjiku Family',
    primary_contact_phone: null,
    primary_contact_email: null,
    address: null,
  },
];
const householdHookState: {
  households: typeof mockHouseholds;
  isLoading: boolean;
  error: Error | null;
} = { households: mockHouseholds, isLoading: false, error: null };

vi.mock('@/hooks/useHouseholds', async () => {
  const actual = await vi.importActual('@/hooks/useHouseholds');
  return {
    ...actual,
    useHouseholds: () => ({
      households: householdHookState.households,
      createHousehold: mockCreateHousehold,
      isCreating: false,
      isLoading: householdHookState.isLoading,
      error: householdHookState.error,
    }),
  };
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div data-testid="card-content">{children}</div>,
  CardHeader: ({ children }: any) => <div data-testid="card-header">{children}</div>,
  CardTitle: ({ children }: any) => <h3 data-testid="card-title">{children}</h3>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, variant, size }: any) => (
    <button type={type} onClick={onClick} disabled={disabled} data-variant={variant} data-size={size}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, id, type, placeholder, required }: any) => (
    <input id={id} value={value} onChange={onChange} type={type} placeholder={placeholder} required={required} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open, onOpenChange }: any) => (
    <div data-testid="dialog" data-open={open}>{children}</div>
  ),
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogTrigger: ({ children, asChild }: any) => <div data-testid="dialog-trigger">{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => <span data-testid="badge" data-variant={variant}>{children}</span>,
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, onSubmit, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag onSubmit={onSubmit} {...props}>{children}</Tag>;
  },
  CircularProgress: () => <span data-testid="spinner" />,
}));

vi.mock('@mui/icons-material/Add', () => ({ default: () => <span data-testid="add-icon" /> }));
vi.mock('@mui/icons-material/Mail', () => ({ default: () => <span data-testid="mail-icon" /> }));
vi.mock('@mui/icons-material/People', () => ({ default: () => <span data-testid="people-icon" /> }));
vi.mock('@mui/icons-material/Phone', () => ({ default: () => <span data-testid="phone-icon" /> }));
vi.mock('@mui/icons-material/Place', () => ({ default: () => <span data-testid="place-icon" /> }));

import { HouseholdManagement } from '@/components/finance/HouseholdManagement';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('HouseholdManagement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    householdHookState.households = mockHouseholds;
    householdHookState.isLoading = false;
    householdHookState.error = null;
  });

  it('renders a retryable failure instead of an empty household list', () => {
    householdHookState.error = new Error('households offline');
    wrap(<HouseholdManagement />);
    expect(screen.getByText('Failed to load households')).toBeInTheDocument();
    expect(screen.queryByText('No households found.')).toBeNull();
    expect(screen.queryByText('The Kamau Family')).toBeNull();
  });

  it('reserves the empty message for a successful empty response', () => {
    householdHookState.households = [];
    wrap(<HouseholdManagement />);
    expect(screen.getByText('No households found.')).toBeInTheDocument();
    expect(screen.queryByText('Failed to load households')).toBeNull();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<HouseholdManagement />);
    expect(container).toBeTruthy();
  });

  it('shows Household Management heading', () => {
    wrap(<HouseholdManagement />);
    expect(screen.getByText('Household Management')).toBeInTheDocument();
  });

  it('shows description text', () => {
    wrap(<HouseholdManagement />);
    expect(screen.getByText(/Group students by family/i)).toBeInTheDocument();
  });

  it('shows New Household button', () => {
    wrap(<HouseholdManagement />);
    expect(screen.getByText('New Household')).toBeInTheDocument();
  });

  it('renders household cards', () => {
    wrap(<HouseholdManagement />);
    expect(screen.getByText('The Kamau Family')).toBeInTheDocument();
    expect(screen.getByText('The Wanjiku Family')).toBeInTheDocument();
  });

  it('shows phone number when available', () => {
    wrap(<HouseholdManagement />);
    expect(screen.getByText('+254700000001')).toBeInTheDocument();
  });

  it('shows email when available', () => {
    wrap(<HouseholdManagement />);
    expect(screen.getByText('kamau@example.com')).toBeInTheDocument();
  });

  it('shows address when available', () => {
    wrap(<HouseholdManagement />);
    expect(screen.getByText('123 Main St, Nairobi')).toBeInTheDocument();
  });

  it('shows Active badge for each household', () => {
    wrap(<HouseholdManagement />);
    const badges = screen.getAllByText('Active');
    expect(badges.length).toBe(mockHouseholds.length);
  });

  it('shows View Details button for each household', () => {
    wrap(<HouseholdManagement />);
    const viewButtons = screen.getAllByText('View Details');
    expect(viewButtons.length).toBe(mockHouseholds.length);
  });

  it('shows Create Household dialog trigger', () => {
    wrap(<HouseholdManagement />);
    expect(screen.getByTestId('dialog-trigger')).toBeInTheDocument();
  });

  it('shows Household Name label in form', () => {
    wrap(<HouseholdManagement />);
    expect(screen.getByText('Household Name')).toBeInTheDocument();
  });

  it('shows Phone Number label in form', () => {
    wrap(<HouseholdManagement />);
    expect(screen.getByText('Phone Number')).toBeInTheDocument();
  });

  it('shows Email label in form', () => {
    wrap(<HouseholdManagement />);
    expect(screen.getByText('Email')).toBeInTheDocument();
  });

  it('shows Address label in form', () => {
    wrap(<HouseholdManagement />);
    expect(screen.getByText('Address')).toBeInTheDocument();
  });

  it('shows Create Household submit button in form', () => {
    wrap(<HouseholdManagement />);
    expect(screen.getAllByText('Create Household').length).toBeGreaterThanOrEqual(1);
  });

  it('submits the create payload using backend DTO field names, omitting empty optionals and unknown keys', () => {
    const { container } = wrap(<HouseholdManagement />);

    fireEvent.change(container.querySelector('#household_name')!, {
      target: { value: 'The Otieno Family' },
    });
    fireEvent.change(container.querySelector('#phone')!, {
      target: { value: '+254711111111' },
    });

    fireEvent.submit(container.querySelector('form')!);

    expect(mockCreateHousehold).toHaveBeenCalledTimes(1);
    const [payload] = mockCreateHousehold.mock.calls[0];
    // Maps to backend CreateHouseholdDto field names
    expect(payload).toEqual({
      name: 'The Otieno Family',
      primary_contact_phone: '+254711111111',
      primary_contact_email: undefined,
      address: undefined,
    });
    // Never sends client-trusted / non-whitelisted keys
    expect(payload).not.toHaveProperty('household_name');
    expect(payload).not.toHaveProperty('phone');
    expect(payload).not.toHaveProperty('email');
    expect(payload).not.toHaveProperty('school_id');
    expect(payload).not.toHaveProperty('primary_guardian_id');
  });
});
