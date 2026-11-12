// FR-014 (BP-BLUEPRINT-0713-THANKS-001): the guarded-off legacy
// POST /alumni/donations/:id/thank-you is no longer called by the portal and
// the donations table no longer shows a thank-you action or "Pending" status.
// Thank-yous move to event operations (separate author and dispatcher).
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { axe, toHaveNoViolations } from 'jest-axe';

expect.extend(toHaveNoViolations);

const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: (...a: unknown[]) => post(...a), get: vi.fn(), patch: vi.fn() } }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/hooks/queries/useDocumentsAlumni', () => ({
  useAlumniDonations: () => ({
    data: [{ id: 'd1', donor_name: 'A. Mensah', amount: '500.00', currency: 'KES', donation_type: 'monetary', donation_date: '2026-10-01', thank_you_sent: false }],
    isLoading: false, error: null, refetch: vi.fn(),
  }),
  useAlumniDonationStats: () => ({ data: { totalDonations: 1, totalAmount: '500.00', currency: 'KES' }, isLoading: false, error: null, refetch: vi.fn() }),
}));
vi.mock('@/hooks/useAlumni', () => ({ useAlumniStats: () => ({ data: { activeAlumni: 1 }, isLoading: false, error: null, refetch: vi.fn() }) }));

import * as alumniApi from '@/lib/api/alumni';
import AlumniDonations from '@/pages/alumni/AlumniDonations';

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );

describe('FR-014 legacy donation thank-you removed', () => {
  it('the alumni API no longer exports a thank-you sender', () => {
    expect((alumniApi as unknown as Record<string, unknown>).markThankYouSent).toBeUndefined();
  });

  it('the donations table has no thank-you column, action or pending status', () => {
    const { container, queryByRole } = wrap(<AlumniDonations />);
    expect(container.textContent).toContain('A. Mensah');
    expect(container.textContent).not.toMatch(/thank you/i);
    expect(container.textContent).not.toMatch(/\bPending\b/);
    expect(queryByRole('button', { name: /thank/i })).toBeNull();
    expect(post).not.toHaveBeenCalled();
  });

  it('has no axe violations', async () => {
    const { container } = wrap(<AlumniDonations />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
