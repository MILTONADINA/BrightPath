/**
 * AlumniDonations now renders the feature 44 contribution families instead of
 * the legacy free-typed donation table and its totals (FR-002, FR-005).
 * Behaviour per row is covered in ./contributions/US-44.*.test.tsx.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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
