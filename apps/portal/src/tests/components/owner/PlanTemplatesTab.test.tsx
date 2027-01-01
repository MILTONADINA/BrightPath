import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const fetchPlanTemplates = vi.fn();
const updatePlanTemplate = vi.fn();
const duplicatePlanTemplate = vi.fn();
const archivePlanTemplate = vi.fn();

vi.mock('@/lib/api/owner', () => ({
  fetchPlanTemplates: (...args: unknown[]) => fetchPlanTemplates(...args),
  updatePlanTemplate: (...args: unknown[]) => updatePlanTemplate(...args),
  duplicatePlanTemplate: (...args: unknown[]) => duplicatePlanTemplate(...args),
  archivePlanTemplate: (...args: unknown[]) => archivePlanTemplate(...args),
}));

const toast = vi.fn();
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast }) }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div>{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({ Badge: ({ children }: any) => <span>{children}</span> }));

vi.mock('@/components/owner/CustomPlanBuilder', () => ({
  CustomPlanBuilder: () => <div data-testid="CustomPlanBuilder">CustomPlanBuilder</div>
}));

vi.mock('@/components/owner/PlanTemplateEditDialog', () => ({
  PlanTemplateEditDialog: ({ open }: any) => (open ? <div data-testid="edit-dialog" /> : null)
}));

vi.mock('@/components/ui/confirmation-dialog', () => ({
  ConfirmationDialog: ({ open }: any) => (open ? <div data-testid="confirm-dialog" /> : null)
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry: () => void }) => (
    <div role="alert">{title}<button onClick={retry}>Retry</button></div>
  ),
}));

import { PlanTemplatesTab } from '@/components/owner/PlanTemplatesTab';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
  );
};

const sampleTemplate = {
  id: '11111111-1111-1111-1111-111111111111',
  name: 'Basic',
  status: 'active',
  pricing: { base_monthly: 1000, currency: 'USD' },
  features: { a: true },
  parameters: {},
  version: 1,
  created_at: '',
  updated_at: '',
};

describe('PlanTemplatesTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchPlanTemplates.mockResolvedValue([sampleTemplate]);
    duplicatePlanTemplate.mockResolvedValue({ ...sampleTemplate, id: 'p2' });
  });

  it('renders the template rows with wired action buttons', async () => {
    wrap(<PlanTemplatesTab />);
    expect(await screen.findByLabelText('Edit plan Basic')).toBeTruthy();
    expect(screen.getByLabelText('Duplicate plan Basic')).toBeTruthy();
    expect(screen.getByLabelText('Archive plan Basic')).toBeTruthy();
    expect(screen.getByText('$ 1,000')).toBeTruthy();
    expect(screen.queryByText(/KES/)).toBeNull();
  });

  it("shows the currency the server derived, before any text in the row (J111)", async () => {
    fetchPlanTemplates.mockResolvedValue([{ ...sampleTemplate, currency: 'KES' }]);
    wrap(<PlanTemplatesTab />);
    expect(await screen.findByText('KSh 1,000')).toBeTruthy();
    expect(screen.queryByText('$ 1,000')).toBeNull();
  });

  it('J111: shows a minor-unit TND price with three decimals', async () => {
    fetchPlanTemplates.mockResolvedValue([
      { ...sampleTemplate, currency: 'TND', pricing: { base_monthly_minor: '2250765' } },
    ]);
    wrap(<PlanTemplatesTab />);
    expect(await screen.findByText('TND 2,250.765')).toBeTruthy();
  });

  it('opens the edit dialog when Edit is clicked', async () => {
    wrap(<PlanTemplatesTab />);
    fireEvent.click(await screen.findByLabelText('Edit plan Basic'));
    expect(screen.getByTestId('edit-dialog')).toBeTruthy();
  });

  it('calls duplicate API when Duplicate is clicked', async () => {
    wrap(<PlanTemplatesTab />);
    fireEvent.click(await screen.findByLabelText('Duplicate plan Basic'));
    await waitFor(() =>
      expect(duplicatePlanTemplate).toHaveBeenCalledWith(sampleTemplate.id),
    );
  });

  it('opens the archive confirmation when Archive is clicked', async () => {
    wrap(<PlanTemplatesTab />);
    fireEvent.click(await screen.findByLabelText('Archive plan Basic'));
    expect(screen.getByTestId('confirm-dialog')).toBeTruthy();
  });

  it('does not render an empty catalogue or actions when the read fails', async () => {
    fetchPlanTemplates.mockRejectedValueOnce(new Error('catalogue offline'));

    wrap(<PlanTemplatesTab />);

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not be loaded/i);
    expect(screen.queryByText('Custom Plan Builder')).toBeNull();
    expect(screen.queryByLabelText('Edit plan Basic')).toBeNull();
  });
});
