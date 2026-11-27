/**
 * AlumniDonations now renders the feature 44 contribution families instead of
 * the legacy free-typed donation table and its totals (FR-002, FR-005).
 * Behaviour per row is covered in ./contributions/US-44.*.test.tsx.
 */
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn().mockResolvedValue({ data: { items: [], next_cursor: null } }), post: vi.fn() },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ hasAnyRole: () => true }) }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/hooks/queries/useDocumentsAlumni', () => ({ useAlumni: () => ({ data: [] }) }));
vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

import AlumniDonations from '@/pages/alumni/AlumniDonations';
import { backendApi } from '@/lib/api/backendApi';

function wrap() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><AlumniDonations /></QueryClientProvider>);
}

describe('AlumniDonations', () => {
  it('renders the Money, Goods and Service family tabs', () => {
    wrap();
    expect(screen.getByRole('tab', { name: 'Money' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Goods' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Service' })).toBeInTheDocument();
  });

  it('INV-TRUTH-001: shows no legacy typed-amount totals', () => {
    wrap();
    expect(screen.queryByText('Total Donations')).toBeNull();
    expect(screen.queryByText('Average Donation')).toBeNull();
  });
});

// Test Coverage Map: PRODUCT-D4-BPB-ALUMNI-CONTRIBUTION-MODEL, BP-BLUEPRINT-0695-001 (US-44.1).
describe('graph-alumni-contribution-model D4 behaviour', () => {
  it('BP-BLUEPRINT-0695-AC-001 A service or in-kind offer is not settlement or custody', async () => {
    const offerInstant = {
      local: '2026-03-01T10:00:00',
      timezone_calendar_version: 'Africa/Nairobi@2026a/gregorian',
      source: 'offer_operation',
    };
    const offer = (id: string, family: string) => ({
      id,
      family,
      state: 'OFFERED',
      alumni_id: '11111111-1111-4111-8111-111111111111',
      relationship_version_id: '22222222-2222-4222-8222-222222222222',
      finance_settlement_id: null,
      instants: {
        offer_at: offerInstant,
        receipt_at: null,
        acceptance_at: null,
        allocation_at: null,
        service_completed_at: null,
      },
    });
    const pages: Record<string, unknown[]> = {
      in_kind: [offer('aaaaaaaa-0000-4000-8000-0000000000a1', 'in_kind')],
      engagement: [offer('aaaaaaaa-0000-4000-8000-0000000000a2', 'engagement')],
    };
    const get = backendApi.get as unknown as ReturnType<typeof vi.fn>;
    get.mockImplementation((_url: string, config?: { params?: { family?: string } }) =>
      Promise.resolve({ data: { items: pages[config?.params?.family ?? ''] ?? [], next_cursor: null } }),
    );
    wrap();

    // Money: no offer ever appears as settled money, and there is no total.
    expect(screen.queryByText(/Settled/)).toBeNull();
    expect(screen.queryByText('Total Donations')).toBeNull();

    for (const tab of ['Service', 'Goods'] as const) {
      fireEvent.click(screen.getByRole('tab', { name: tab }));
      const chip = (await screen.findByText('Offered')).closest('[data-state]') as HTMLElement;
      expect(chip).toHaveAttribute('data-state', 'OFFERED');
      const panel = screen.getByRole('tabpanel');
      // No shared "completed" status, no settled amount, no accepted custody.
      expect(within(panel).queryByText(/^Completed/)).toBeNull();
      expect(within(panel).queryByText(/Received into custody/)).toBeNull();
      expect(within(panel).queryByText(/Settled|KES|USD/)).toBeNull();
      const headers = within(panel).getAllByRole('columnheader').map((cell) => cell.textContent ?? '');
      expect(headers).not.toContain('Completed');
      expect(headers.join(' ')).not.toMatch(/amount/i);
      // Completion and acceptance instants are absent until evidenced.
      const completion = panel.querySelector('[data-instant="service_completed_at"]') as HTMLElement;
      expect(completion).toHaveTextContent('Not recorded');
      const acceptance = panel.querySelector('[data-instant="acceptance_at"]') as HTMLElement;
      expect(acceptance).toHaveTextContent('Not recorded');
    }
    // Recording the offers made no money write and no settlement link.
    expect((backendApi.post as unknown as ReturnType<typeof vi.fn>).mock.calls.length).toBe(0);
  });
});
