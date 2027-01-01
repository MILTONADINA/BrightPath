import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <h2 data-testid="card-title" {...props}>{children}</h2>,
  CardDescription: ({ children, ...props }: any) => <p data-testid="card-description" {...props}>{children}</p>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label data-testid="label" htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, placeholder, value, onChange, ...props }: any) => (
    <input data-testid={`input-${id || 'field'}`} id={id} placeholder={placeholder} value={value} onChange={onChange} {...props} />
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: () => <hr data-testid="separator" />,
}));

import { OwnerPlanPricingSummary } from '@/components/owner/OwnerPlanPricingSummary';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  pricing: { monthly: '50000.00', annual: '510000.00' },
  currency: 'KES',
  cadence: 'monthly',
  planName: '',
  setPlanName: vi.fn(),
  onSaveTemplate: vi.fn(),
};

describe('OwnerPlanPricingSummary', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('shows Live Pricing title', () => {
    wrap(<OwnerPlanPricingSummary {...defaultProps} />);
    expect(screen.getByText('Live Pricing')).toBeTruthy();
  });

  it('shows Calculated in real-time description', () => {
    wrap(<OwnerPlanPricingSummary {...defaultProps} />);
    expect(screen.getByText('Calculated in real-time')).toBeTruthy();
  });

  it('shows Monthly label', () => {
    wrap(<OwnerPlanPricingSummary {...defaultProps} />);
    expect(screen.getByText('Monthly')).toBeTruthy();
  });

  it('shows Annual label', () => {
    wrap(<OwnerPlanPricingSummary {...defaultProps} />);
    expect(screen.getByText('Annual')).toBeTruthy();
  });

  it('displays monthly pricing value', () => {
    wrap(<OwnerPlanPricingSummary {...defaultProps} />);
    expect(screen.getByText('KSh 50,000')).toBeTruthy();
  });

  it('names the currency of the plan and no other', () => {
    const { container } = wrap(<OwnerPlanPricingSummary {...defaultProps} />);
    expect(screen.getByText(/published KES catalog/)).toBeTruthy();
    expect(container.textContent).not.toMatch(/USD|\$/);
  });

  it('shows Plan Template Name label', () => {
    wrap(<OwnerPlanPricingSummary {...defaultProps} />);
    expect(screen.getByText('Plan Template Name')).toBeTruthy();
  });

  it('renders plan name input', () => {
    wrap(<OwnerPlanPricingSummary {...defaultProps} />);
    expect(screen.getByTestId('input-plan-name')).toBeTruthy();
  });

  it('plan name input has correct placeholder', () => {
    wrap(<OwnerPlanPricingSummary {...defaultProps} />);
    const input = screen.getByTestId('input-plan-name') as HTMLInputElement;
    expect(input.placeholder).toBe('Custom Enterprise Plan');
  });

  it('shows Save as Template button', () => {
    wrap(<OwnerPlanPricingSummary {...defaultProps} />);
    expect(screen.getByText('Save as Template')).toBeTruthy();
  });

  it('Save as Template button is disabled when planName is empty', () => {
    wrap(<OwnerPlanPricingSummary {...defaultProps} planName="" />);
    const btn = screen.getByText('Save as Template').closest('button');
    expect(btn?.disabled).toBe(true);
  });

  it('Save as Template button is enabled when planName has value', () => {
    wrap(<OwnerPlanPricingSummary {...defaultProps} planName="My Custom Plan" />);
    const btn = screen.getByText('Save as Template').closest('button');
    expect(btn?.disabled).toBe(false);
  });

  it('calls onSaveTemplate when button is clicked with plan name', () => {
    const onSaveTemplate = vi.fn();
    wrap(<OwnerPlanPricingSummary {...defaultProps} planName="My Plan" onSaveTemplate={onSaveTemplate} />);
    fireEvent.click(screen.getByText('Save as Template'));
    expect(onSaveTemplate).toHaveBeenCalled();
  });

  it('shows separator elements', () => {
    wrap(<OwnerPlanPricingSummary {...defaultProps} />);
    const separators = screen.getAllByTestId('separator');
    expect(separators.length).toBeGreaterThan(0);
  });

  it('shows pricing footnotes', () => {
    wrap(<OwnerPlanPricingSummary {...defaultProps} />);
    expect(screen.getByText(/Pricing includes all discounts/)).toBeTruthy();
  });

  it('shows monthly cadence note when cadence is monthly', () => {
    wrap(<OwnerPlanPricingSummary {...defaultProps} cadence="monthly" />);
    expect(screen.getByText(/monthly terms/)).toBeTruthy();
  });

  it('shows annual cadence note when cadence is annual', () => {
    wrap(<OwnerPlanPricingSummary {...defaultProps} cadence="annual" />);
    expect(screen.getByText(/annual terms/)).toBeTruthy();
  });
});
