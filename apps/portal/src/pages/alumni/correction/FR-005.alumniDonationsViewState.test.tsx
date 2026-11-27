/**
 * FR-005 / FR-006 (BP-UX-STATE-MODEL-001) on Alumni Contributions.
 * Feature 44 replaced the summed donation dashboard: there is no donor total
 * and no "0 alumni". A failed or pending read is never an empty family, and a
 * provider-degraded read is not a generic error.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import AlumniDonations from '../AlumniDonations';

type Q = {
  data: unknown;
  isPending: boolean;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  dataUpdatedAt: number;
  refetch: () => Promise<unknown>;
};

const q = (over: Partial<Q> = {}): Q => ({
  data: { items: [], next_cursor: null },
  isPending: false,
  isLoading: false,
  isError: false,
  error: null,
  dataUpdatedAt: 0,
  refetch: vi.fn().mockResolvedValue(undefined),
  ...over,
});

let page = q();

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    hasAnyRole: () => true,
    getCurrentOrganizationId: () => 'org-1',
  }),
}));
vi.mock('@/hooks/queries/useDocumentsAlumni', () => ({
  useAlumni: () => ({ data: [] }),
}));
vi.mock('@/hooks/queries/useAlumniContributions', () => ({
  useContributionStaffAccess: () => true,
  useAlumniContributionPage: () => page,
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

const err = (code: string, status = 500) => ({
  response: { status, data: { error: { code, message: 'ignored' } } },
});

describe('FR-005 alumni donations view state', () => {
  beforeEach(() => {
    page = q();
  });

  it('a failed donations read is error with retry, never "No donations recorded"', () => {
    page = q({ data: undefined, isError: true, error: err('INTERNAL.SERVER.ERROR') });
    render(<AlumniDonations />);
    expect(screen.getAllByTestId('contribution-error').length).toBeGreaterThan(0);
    expect(screen.queryByText('No donations recorded')).toBeNull();
    expect(screen.queryByTestId('contribution-empty')).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: 'Retry' })[0]);
    expect(page.refetch).toHaveBeenCalled();
  });

  it('pending summary reads show loading, not zero figures', () => {
    page = q({ data: undefined, isLoading: true, isPending: true });
    render(<AlumniDonations />);
    expect(screen.getAllByTestId('contribution-loading').length).toBeGreaterThan(0);
    expect(screen.queryByText('Donation Count')).toBeNull();
    expect(screen.queryByText('0 alumni')).toBeNull();
    expect(screen.queryByTestId('contribution-empty')).toBeNull();
  });

  it('a failed summary read is not "0 alumni"', () => {
    page = q({
      data: undefined,
      isError: true,
      error: err('PROVIDER.SERVICE.DEGRADED'),
    });
    render(<AlumniDonations />);
    expect(screen.getAllByTestId('contribution-degraded').length).toBeGreaterThan(0);
    expect(screen.queryByText('Active Alumni')).toBeNull();
    expect(screen.queryByText('0 alumni')).toBeNull();
    expect(screen.queryByTestId('contribution-empty')).toBeNull();
    expect(screen.queryByTestId('contribution-error')).toBeNull();
  });

  it('a complete empty list shows the truthful empty state', () => {
    render(<AlumniDonations />);
    expect(
      screen.getByText(
        'No money contribution is linked to a finance settlement yet. Money counts only after Finance records the settlement and it is linked here.',
      ),
    ).toBeInTheDocument();
  });
});
