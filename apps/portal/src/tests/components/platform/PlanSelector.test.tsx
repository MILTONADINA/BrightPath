import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/integrations/supabase/types', () => ({ Database: {} }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, size, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant} data-size={size} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...props }: any) => (
    <span data-testid="badge" data-variant={variant} {...props}>{children}</span>
  ),
}));

import { PlanSelector } from '@/components/platform/PlanSelector';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockPlans = [
  {
    id: 'plan-1',
    name: 'Starter Plan',
    tier: 'starter',
    is_active: true,
    description: 'For small schools',
    price_monthly: '5000.00',
    price_annually: '60000.00',
    currency: 'KES',
    max_students: 200,
    max_teachers: 20,
  },
  {
    id: 'plan-2',
    name: 'Pro Plan',
    tier: 'professional',
    is_active: false,
    description: 'For medium schools',
    price_monthly: '15000.00',
    price_annually: '180000.00',
    currency: 'KES',
    max_students: 1000,
    max_teachers: 100,
  },
];

const defaultProps = {
  plans: mockPlans as any,
  isLoading: false,
  onCreatePlan: vi.fn(),
  onEditPlan: vi.fn(),
  onDeletePlan: vi.fn(),
};

describe('PlanSelector', () => {
  it('renders the card', () => {
    wrap(<PlanSelector {...defaultProps} />);
    expect(screen.getAllByTestId('card').length).toBeGreaterThanOrEqual(1);
  });

  it('shows Subscription Plans title', () => {
    wrap(<PlanSelector {...defaultProps} />);
    expect(screen.getByText('Subscription Plans')).toBeTruthy();
  });

  it('shows description', () => {
    wrap(<PlanSelector {...defaultProps} />);
    expect(screen.getByText(/Create and manage subscription tiers/)).toBeTruthy();
  });

  it('renders Create Plan button', () => {
    wrap(<PlanSelector {...defaultProps} />);
    expect(screen.getByText('Create Plan')).toBeTruthy();
  });

  it('calls onCreatePlan when Create Plan button clicked', () => {
    const onCreatePlan = vi.fn();
    wrap(<PlanSelector {...defaultProps} onCreatePlan={onCreatePlan} />);
    screen.getByText('Create Plan').click();
    expect(onCreatePlan).toHaveBeenCalled();
  });

  it('shows loading text when isLoading', () => {
    wrap(<PlanSelector {...defaultProps} isLoading={true} />);
    expect(screen.getByText('Loading plans...')).toBeTruthy();
  });

  it('shows empty state when no plans', () => {
    wrap(<PlanSelector {...defaultProps} plans={[]} />);
    expect(screen.getByText(/No subscription plans yet/)).toBeTruthy();
  });

  it('shows empty state when plans is undefined', () => {
    wrap(<PlanSelector {...defaultProps} plans={undefined} />);
    expect(screen.getByText(/No subscription plans yet/)).toBeTruthy();
  });

  it('renders plan names', () => {
    wrap(<PlanSelector {...defaultProps} />);
    expect(screen.getByText('Starter Plan')).toBeTruthy();
    expect(screen.getByText('Pro Plan')).toBeTruthy();
  });

  it('renders plan tiers as badges', () => {
    wrap(<PlanSelector {...defaultProps} />);
    expect(screen.getByText('starter')).toBeTruthy();
    expect(screen.getByText('professional')).toBeTruthy();
  });

  it('renders monthly price', () => {
    wrap(<PlanSelector {...defaultProps} />);
    expect(screen.getByText('5000.00/month (KES)')).toBeTruthy();
  });

  it('does not render the unsupported class limit', () => {
    wrap(<PlanSelector {...defaultProps} />);
    expect(screen.queryByText('Classes:')).toBeNull();
  });

  it('renders max_students', () => {
    wrap(<PlanSelector {...defaultProps} />);
    expect(screen.getByText('200')).toBeTruthy();
  });

  it('renders edit and delete buttons for each plan', () => {
    wrap(<PlanSelector {...defaultProps} />);
    const buttons = screen.getAllByRole('button');
    // Create + 2 edit + 2 delete = 5 buttons min
    expect(buttons.length).toBeGreaterThanOrEqual(5);
  });

  it('calls onEditPlan when edit button clicked', () => {
    const onEditPlan = vi.fn();
    wrap(<PlanSelector {...defaultProps} onEditPlan={onEditPlan} />);
    const editButtons = screen.getAllByRole('button');
    // The first plan's edit button is index 1 (after Create Plan)
    editButtons[1].click();
    expect(onEditPlan).toHaveBeenCalled();
  });

  it('calls onDeletePlan with plan id when delete clicked', () => {
    const onDeletePlan = vi.fn();
    wrap(<PlanSelector {...defaultProps} onDeletePlan={onDeletePlan} />);
    const buttons = screen.getAllByRole('button');
    // button order: Create Plan, Edit (plan1), Delete (plan1), Edit (plan2), Delete (plan2)
    buttons[2].click();
    expect(onDeletePlan).toHaveBeenCalledWith('plan-1');
  });

  it('renders plan descriptions', () => {
    wrap(<PlanSelector {...defaultProps} />);
    expect(screen.getByText('For small schools')).toBeTruthy();
  });
});
