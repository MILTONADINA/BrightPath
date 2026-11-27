// FR-014 (BP-BLUEPRINT-0713-THANKS-001): the guarded-off legacy
// POST /alumni/donations/:id/thank-you is no longer called by the portal and
// the donations table no longer shows a thank-you action or "Pending" status.
// Thank-yous move to event operations (separate author and dispatcher).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { axe, toHaveNoViolations } from 'jest-axe';

expect.extend(toHaveNoViolations);

const api = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn(), patch: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ hasAnyRole: () => true }) }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/hooks/queries/useDocumentsAlumni', () => ({
  useAlumni: () => ({ data: [{ id: ALUMNUS_ID, full_name: 'A. Mensah' }] }),
}));
import { ALUMNUS_ID, SETTLEMENT_ID, makeItem } from './contributions/contribution-test-utils';

beforeEach(() => {
  api.post.mockReset();
  api.get.mockImplementation(async (path: string, config?: { params?: { family?: string } }) => {
    if (path !== '/alumni/contributions') throw new Error(`Unexpected read: ${path}`);
    return { data: { items: config?.params?.family === 'finance' ? [makeItem({
      family: 'finance', state: 'RECEIVED_SETTLED', finance_settlement_id: SETTLEMENT_ID,
    })] : [], next_cursor: null } };
  });
});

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

  it('the donations table has no thank-you column, action or pending status', async () => {
    const { container, queryByRole, findByText } = wrap(<AlumniDonations />);
    expect(await findByText('A. Mensah')).toBeInTheDocument();
    expect(await findByText(`From settlement ${SETTLEMENT_ID}`)).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/thank you/i);
    expect(container.textContent).not.toMatch(/\bPending\b/);
    expect(queryByRole('button', { name: /thank/i })).toBeNull();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('has no axe violations', async () => {
    const { container, findByText } = wrap(<AlumniDonations />);
    await findByText('A. Mensah');
    expect(await axe(container)).toHaveNoViolations();
  });
});
