import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { PlanTemplate } from '@/types/common';
import { formatMoneyWithCurrencySymbol } from '@/lib/currency-code-display';

const api = vi.hoisted(() => ({
  get: vi.fn<(path: string) => Promise<{ data: unknown }>>(),
}));

vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: api.get } }));

import PlanManagement from '@/pages/platform/PlanManagement';

const stamp = '2026-01-01T00:00:00.000Z';
const basic: PlanTemplate = {
  id: 'plan-basic',
  name: 'Basic',
  description: 'For a single small school',
  tier: 'basic',
  status: 'active',
  version: 1,
  pricing: { monthly: '29.00', annual: '290.00' },
  features: { attendance_tracking: true, sms_notifications: false, parent_portal: true },
  parameters: {},
  created_at: stamp,
  updated_at: stamp,
};
const enterprise: PlanTemplate = {
  ...basic,
  id: 'plan-ent',
  name: 'Enterprise',
  description: 'Multi-campus groups',
  tier: 'enterprise',
  pricing: { monthly: '499.50', annual: '4995.00' },
  features: { advanced_analytics: true },
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PlanManagement />
    </QueryClientProvider>,
  );
}

function planCard(name: string) {
  const el = screen.getByRole('heading', { name }).closest('.MuiPaper-root');
  if (!(el instanceof HTMLElement)) throw new Error(`no card for ${name}`);
  return el;
}

beforeEach(() => {
  api.get.mockReset();
});

describe('PlanManagement', () => {
  it('reads the plan catalogue from GET /platform/plans', async () => {
    api.get.mockResolvedValue({ data: [basic] });
    renderPage();
    expect(screen.getByRole('heading', { name: 'Plan Management' })).toBeInTheDocument();
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/platform/plans'));
  });

  it('renders one card per plan with tier, name, description and USD monthly price', async () => {
    api.get.mockResolvedValue({ data: [basic, enterprise] });
    renderPage();
    const basicCard = await waitFor(() => planCard('Basic'));
    expect(within(basicCard).getByText('basic')).toBeInTheDocument();
    expect(within(basicCard).getByText('For a single small school')).toBeInTheDocument();
    expect(within(basicCard).getByText(formatMoneyWithCurrencySymbol('29.00', 'USD'))).toBeInTheDocument();

    const entCard = planCard('Enterprise');
    expect(within(entCard).getByText('enterprise')).toBeInTheDocument();
    expect(within(entCard).getByText(formatMoneyWithCurrencySymbol('499.50', 'USD'))).toBeInTheDocument();
  });

  it('lists only the enabled features, in readable form', async () => {
    api.get.mockResolvedValue({ data: [basic] });
    renderPage();
    const card = await waitFor(() => planCard('Basic'));
    const features = within(card).getAllByRole('listitem').map((li) => li.textContent);
    expect(features).toEqual(['• attendance tracking', '• parent portal']);
  });

  it('keeps plan editing disabled with an accessible "coming soon" name', async () => {
    api.get.mockResolvedValue({ data: [basic, enterprise] });
    renderPage();
    const edits = await screen.findAllByRole('button', { name: 'Edit Plan (coming soon)' });
    expect(edits).toHaveLength(2);
    edits.forEach((button) => expect(button).toBeDisabled());
  });

  it('renders no plan card when the catalogue response is not exact money', async () => {
    api.get.mockResolvedValue({ data: [{ ...basic, pricing: { monthly: 29, annual: 290 } }] });
    renderPage();
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByRole('heading', { name: 'Basic' })).toBeNull();
  });
});
