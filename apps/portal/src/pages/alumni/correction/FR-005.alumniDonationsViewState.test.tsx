/**
 * FR-005 / FR-006 (BP-UX-STATE-MODEL-001) on Alumni Donations: a failed or
 * pending read never renders as zero money, zero donors or "No donations";
 * side states follow the registered code only.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import AlumniDonations from '../AlumniDonations';

type Q = { data: unknown; isPending: boolean; error: unknown; refetch: () => Promise<unknown> };
const q = (over: Partial<Q> = {}): Q => ({ data: undefined, isPending: false, error: null, refetch: vi.fn().mockResolvedValue(undefined), ...over });
let donations = q();
let donationStats = q();
let alumniStats = q();
vi.mock('@/hooks/queries/useDocumentsAlumni', () => ({
  useAlumniDonations: () => donations,
  useAlumniDonationStats: () => donationStats,
}));
vi.mock('@/hooks/useAlumni', () => ({ useAlumniStats: () => alumniStats }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: () => false,
}));

const err = (code: string) => ({ response: { status: 500, data: { error: { code, message: 'ignored' } } } });
const panels = () => screen.getAllByTestId('view-state-panel');

describe('FR-005 alumni donations view state', () => {
  beforeEach(() => {
    donations = q({ data: [] });
    donationStats = q({ data: { totalDonations: 0, totalAmount: '0.00' } });
    alumniStats = q({ data: { activeAlumni: 0 } });
  });

  it('a failed donations read is error with retry, never "No donations recorded"', () => {
    donations = q({ error: err('INTERNAL.SERVER.ERROR') });
    render(<AlumniDonations />);
    const list = panels().find((p) => p.getAttribute('aria-label') === 'Recent donations')!;
    expect(list).toHaveAttribute('data-state', 'error');
    expect(screen.queryByText('No donations recorded')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(donations.refetch).toHaveBeenCalled();
  });

  it('pending summary reads show loading, not zero figures', () => {
    donationStats = q({ isPending: true });
    render(<AlumniDonations />);
    const summary = panels().find((p) => p.getAttribute('aria-label') === 'Donation summary')!;
    expect(summary).toHaveAttribute('data-state', 'loading');
    expect(screen.queryByText('Donation Count')).toBeNull();
  });

  it('a failed summary read is not "0 alumni"', () => {
    alumniStats = q({ error: err('PROVIDER.SERVICE.DEGRADED') });
    render(<AlumniDonations />);
    const summary = panels().find((p) => p.getAttribute('aria-label') === 'Donation summary')!;
    expect(summary).toHaveAttribute('data-state', 'provider_degraded');
    expect(screen.queryByText('Active Alumni')).toBeNull();
  });

  it('a complete empty list shows the truthful empty state', () => {
    render(<AlumniDonations />);
    expect(screen.getByText('No donations recorded')).toBeInTheDocument();
  });
});
