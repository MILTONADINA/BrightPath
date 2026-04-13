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
    household_name: 'The Kamau Family',
    phone: '+254700000001',
    email: 'kamau@example.com',
    address: '123 Main St, Nairobi',
  },
  {
    id: 'hh-2',
    household_name: 'The Wanjiku Family',
    phone: null,
    email: null,
    address: null,
  },
];

vi.mock('@/hooks/useHouseholds', async () => {
  const actual = await vi.importActual('@/hooks/useHouseholds');
  return {
    ...actual,
    useHouseholds: () => ({
      households: mockHouseholds,
      createHousehold: mockCreateHousehold,
      isCreating: false,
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
});
