import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, onClick, ...props }: any) => <div data-testid="card" onClick={onClick} {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value, ...props }: any) => <div data-testid="progress" data-value={value} {...props} />,
}));

vi.mock('lucide-react', () => ({
  default: () => <svg />,
}));

import { PrincipalStatsGrid } from '@/components/principal/PrincipalStatsGrid';

const defaultProps = {
  totalStudents: 450,
  totalStaff: 32,
  feeCollectionRate: 78.5,
  attendanceRate: 91.3,
  attendancePresent: 411,
  attendanceAbsent: 39,
  pendingCount: 3,
  onNavigate: vi.fn(),
};

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PrincipalStatsGrid', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<PrincipalStatsGrid {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('displays totalStudents value', () => {
    wrap(<PrincipalStatsGrid {...defaultProps} />);
    expect(screen.getByText('450')).toBeTruthy();
  });

  it('displays totalStaff value', () => {
    wrap(<PrincipalStatsGrid {...defaultProps} />);
    expect(screen.getByText('32')).toBeTruthy();
  });

  it('displays fee collection rate', () => {
    wrap(<PrincipalStatsGrid {...defaultProps} />);
    expect(screen.getByText('79%')).toBeTruthy();
  });

  it('displays attendance rate', () => {
    wrap(<PrincipalStatsGrid {...defaultProps} />);
    expect(screen.getByText('91%')).toBeTruthy();
  });

  it('displays attendance present and absent counts', () => {
    wrap(<PrincipalStatsGrid {...defaultProps} />);
    expect(screen.getByText(/411 present, 39 absent/)).toBeTruthy();
  });

  it('shows attendance as unavailable rather than a measured 0% when the read failed', () => {
    wrap(
      <PrincipalStatsGrid
        {...defaultProps}
        attendanceRate={null}
        attendancePresent={null}
        attendanceAbsent={null}
      />,
    );

    expect(screen.getByText('Unavailable')).toBeInTheDocument();
    expect(screen.getByText('Unable to load')).toBeInTheDocument();
    expect(screen.queryByText('0%')).not.toBeInTheDocument();
    expect(screen.queryByText(/present, .* absent/)).not.toBeInTheDocument();
  });

  it('still renders a genuine 0% attendance day as a measurement', () => {
    wrap(
      <PrincipalStatsGrid
        {...defaultProps}
        attendanceRate={0}
        attendancePresent={0}
        attendanceAbsent={450}
      />,
    );

    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.getByText(/0 present, 450 absent/)).toBeInTheDocument();
    expect(screen.queryByText('Unable to load')).not.toBeInTheDocument();
  });

  it('displays pending count', () => {
    wrap(<PrincipalStatsGrid {...defaultProps} />);
    expect(screen.getByText('3')).toBeTruthy();
  });

  it('shows Needs attention badge when pendingCount > 0', () => {
    wrap(<PrincipalStatsGrid {...defaultProps} />);
    expect(screen.getByText('Needs attention')).toBeTruthy();
  });

  it('shows All clear text when pendingCount is 0', () => {
    wrap(<PrincipalStatsGrid {...defaultProps} pendingCount={0} />);
    expect(screen.getByText('All clear')).toBeTruthy();
  });

  it('shows pending actions as unavailable rather than all clear when the count failed', () => {
    wrap(<PrincipalStatsGrid {...defaultProps} pendingCount={null} />);

    expect(screen.getByText('Unavailable')).toBeInTheDocument();
    expect(screen.getByText('Unable to load')).toBeInTheDocument();
    expect(screen.queryByText('All clear')).not.toBeInTheDocument();
    expect(screen.queryByText('Needs attention')).not.toBeInTheDocument();
  });

  it('calls onNavigate with /students when student card clicked', () => {
    const onNavigate = vi.fn();
    wrap(<PrincipalStatsGrid {...defaultProps} onNavigate={onNavigate} />);
    const cards = screen.getAllByTestId('card');
    fireEvent.click(cards[0]);
    expect(onNavigate).toHaveBeenCalledWith('/students');
  });

  it('renders five stat cards', () => {
    wrap(<PrincipalStatsGrid {...defaultProps} />);
    const cards = screen.getAllByTestId('card');
    expect(cards.length).toBeGreaterThanOrEqual(5);
  });

  it('renders progress bar for fee collection', () => {
    wrap(<PrincipalStatsGrid {...defaultProps} />);
    const progress = screen.getByTestId('progress');
    expect(progress).toBeTruthy();
  });
});
