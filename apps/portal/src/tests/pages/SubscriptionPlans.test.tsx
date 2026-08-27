/**
 * Regression tests for SubscriptionPlans (R9-28).
 * The page was delete-only: both "Create Plan" buttons and the per-plan "Edit"
 * button had no handlers. They must now open a dialog and upsert via
 * POST /platform/subscription-plans (omit id -> create, send id -> update).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockPost = vi.fn().mockResolvedValue({ data: { success: true } });
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { post: (...args: unknown[]) => mockPost(...args) },
}));

let mockPlans: any[] = [];
vi.mock('@/lib/api/platform', () => ({
  fetchPlanCatalog: () => Promise.resolve(mockPlans),
  fetchPlanFeatures: () => Promise.resolve([]),
  deletePlanCatalogItem: vi.fn(),
}));

const mockToast = vi.fn();
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: mockToast }) }));

vi.mock('@/components/shared/LoadingSpinner', () => ({ LoadingSpinner: () => <div>loading</div> }));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div>{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <p>{children}</p>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <h3>{children}</h3>,
}));
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: any) => (
    <button onClick={onClick} disabled={disabled}>{children}</button>
  ),
}));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children }: any) => <span>{children}</span> }));
vi.mock('@/components/ui/input', () => ({ Input: (props: any) => <input {...props} /> }));
vi.mock('@/components/ui/label', () => ({ Label: ({ children, ...p }: any) => <label {...p}>{children}</label> }));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => (open ? <div data-testid="dialog">{children}</div> : null),
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
}));

import SubscriptionPlans from '@/pages/platform/SubscriptionPlans';

function renderPage() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <SubscriptionPlans />
    </QueryClientProvider>
  );
}

describe('SubscriptionPlans (R9-28)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPlans = [];
    mockPost.mockResolvedValue({ data: { success: true } });
  });

  it('Create Plan opens the dialog and POSTs an upsert WITHOUT an id', async () => {
    renderPage();
    await waitFor(() =>
      expect(screen.getAllByText('Create Plan', { selector: 'button' }).length).toBeGreaterThan(0)
    );
    fireEvent.click(screen.getAllByText('Create Plan', { selector: 'button' })[0]);
    expect(await screen.findByTestId('dialog')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Display Name'), { target: { value: 'Pro' } });
    fireEvent.change(screen.getByLabelText('Monthly Price'), { target: { value: '25' } });
    const createButtons = screen.getAllByText('Create Plan', { selector: 'button' });
    fireEvent.click(createButtons[createButtons.length - 1]);

    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [url, body] = mockPost.mock.calls[0];
    expect(url).toBe('/platform/subscription-plans');
    expect(body).not.toHaveProperty('id');
    // INV-MONEY-002: UpsertSubscriptionPlanDto guards both prices with
    // @IsExactMoney, which rejects a JSON number outright. The typed text must
    // leave as an exact decimal STRING — 25, not '25.00', is a 400.
    expect(body).toMatchObject({ name: 'Pro', monthly_price: '25.00' });
    expect(typeof body.monthly_price).toBe('string');
    expect(typeof body.yearly_price).toBe('string');
    expect(JSON.parse(JSON.stringify(body)).monthly_price).toBe('25.00');
  });

  it('refuses a sub-cent price instead of rounding it into a different plan price', async () => {
    renderPage();
    await waitFor(() =>
      expect(screen.getAllByText('Create Plan', { selector: 'button' }).length).toBeGreaterThan(0)
    );
    fireEvent.click(screen.getAllByText('Create Plan', { selector: 'button' })[0]);
    fireEvent.change(screen.getByLabelText('Display Name'), { target: { value: 'Pro' } });
    fireEvent.change(screen.getByLabelText('Monthly Price'), { target: { value: '25.005' } });
    const createButtons = screen.getAllByText('Create Plan', { selector: 'button' });
    fireEvent.click(createButtons[createButtons.length - 1]);

    await waitFor(() =>
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({ variant: 'destructive' })
      )
    );
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('Edit opens the dialog pre-filled and POSTs WITH the plan id', async () => {
    mockPlans = [
      {
        id: 'plan-9',
        tier_name: 'pro',
        display_name: 'Professional',
        description: null,
        monthly_price: '40.00',
        annual_price: '400.00',
        trial_days: 0,
        is_active: true,
        sort_order: 0,
        metadata: null,
        created_at: '',
        updated_at: '',
      },
    ];
    renderPage();
    await waitFor(() => expect(screen.getByText('Edit')).toBeInTheDocument());
    fireEvent.click(screen.getByText('Edit'));
    expect(await screen.findByTestId('dialog')).toBeInTheDocument();
    expect((screen.getByLabelText('Display Name') as HTMLInputElement).value).toBe('Professional');

    fireEvent.click(screen.getByText('Save Changes'));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    expect(mockPost.mock.calls[0][1]).toMatchObject({ id: 'plan-9', name: 'Professional' });
  });

  it('surfaces the {success:false} envelope as an error instead of a false success', async () => {
    mockPost.mockResolvedValue({ data: { success: false, message: 'Plans table unavailable' } });
    renderPage();
    await waitFor(() =>
      expect(screen.getAllByText('Create Plan', { selector: 'button' }).length).toBeGreaterThan(0)
    );
    fireEvent.click(screen.getAllByText('Create Plan', { selector: 'button' })[0]);
    fireEvent.change(screen.getByLabelText('Display Name'), { target: { value: 'Pro' } });
    const createButtons = screen.getAllByText('Create Plan', { selector: 'button' });
    fireEvent.click(createButtons[createButtons.length - 1]);

    await waitFor(() =>
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({ variant: 'destructive' })
      )
    );
  });
});
