import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { runAxe } from '@/tests/setup/axe-helper';
import type { SchoolStanding } from '@/lib/api/self-signup/contract';
import {
  deferred,
  fakeSignupPort,
  standingFixture,
} from '@/lib/api/self-signup/fixtures.test-helper';
import { TrialStandingBanner } from '@/components/onboarding/TrialStandingBanner';
import { SignupApproverRequiredError } from '@/lib/api/self-signup/refusal';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
describe('trial and retained read-only standing', () => {
  it.each(['pay', 'requestExport'] as const)(
    'shows named-approver guidance for a refused %s, without upgrading access',
    async (operation) => {
      const user = userEvent.setup();
      const client = fakeSignupPort();
      client[operation] = vi.fn(async () => {
        throw new SignupApproverRequiredError();
      });
      render(<TrialStandingBanner client={client} />);
      await user.click(
        await screen.findByRole('button', {
          name: operation === 'pay' ? 'Pay early' : 'Export data',
        })
      );
      expect(
        await screen.findByText(/Invite another person and name them as an approver/)
      ).toHaveTextContent('You cannot approve your own work');
      expect(screen.queryByText('Paid access confirmed by the server.')).not.toBeInTheDocument();
      expect(screen.queryByText(/Export requested/)).not.toBeInTheDocument();
    }
  );
  it.each([7, 3, 1] as const)(
    'shows server %s-day reminder, country/active quote, tax unknown and early paid start',
    async (days) => {
      const client = fakeSignupPort();
      client.standing = vi.fn(async () =>
        standingFixture({
          daysLeft: days,
          reminderDays: days,
          paidPeriodStartsAt: '2026-12-29T12:00:00Z',
        })
      );
      const { container } = render(<TrialStandingBanner client={client} />);
      expect(
        await screen.findByText(new RegExp(`Free trial: ${days} days left`))
      ).toHaveTextContent(`Reminder: ${days} days remaining`);
      expect(screen.getByText('KES 8000.00 per term, prepaid')).toBeInTheDocument();
      expect(screen.getByText('80 active students in KE')).toBeInTheDocument();
      expect(screen.getByText(/Tax has not been determined/)).toBeInTheDocument();
      expect(screen.getByText(/Your paid period starts 2026-12-29/)).toBeInTheDocument();
      expect((await runAxe(container)).violations).toEqual([]);
      const user = userEvent.setup();
      await user.tab();
      expect(screen.getByRole('button', { name: 'Pay early' })).toHaveFocus();
      await user.keyboard('{Enter}');
      await waitFor(() =>
        expect(client.pay).toHaveBeenCalledWith(
          { quoteId: 'quote-1', priceVersion: 'price-1' },
          expect.any(String)
        )
      );
      expect(screen.queryByText('Paid access confirmed by the server.')).not.toBeInTheDocument();
    }
  );
  it('read-only retains export and pay-to-reopen with keyboard and axe coverage', async () => {
    const user = userEvent.setup();
    const client = fakeSignupPort();
    client.standing = vi.fn(async () =>
      standingFixture({ state: 'read_only', daysLeft: 0, reminderDays: null })
    );
    const { container } = render(<TrialStandingBanner client={client} />);
    await screen.findByText(/Read-only: you can view and export/);
    expect(screen.getByText(/Nothing is deleted for non-payment/)).toBeInTheDocument();
    expect((await runAxe(container)).violations).toEqual([]);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Pay to reopen' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Export data' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(await screen.findByText(/Export requested/)).toBeInTheDocument();
    expect(client.requestExport).toHaveBeenCalledOnce();
  });
  it('only a refreshed standing reopens read-only, not a verified payment reply', async () => {
    const user = userEvent.setup();
    const client = fakeSignupPort();
    client.standing = vi.fn(async () =>
      standingFixture({ state: 'read_only', reminderDays: null, daysLeft: 0 })
    );
    vi.mocked(client.pay).mockResolvedValue({ status: 'verified' });
    render(<TrialStandingBanner client={client} />);
    await user.click(await screen.findByRole('button', { name: 'Pay to reopen' }));
    await waitFor(() => expect(client.standing).toHaveBeenCalledTimes(2));
    expect(screen.getByText(/Read-only: you can view and export/)).toBeInTheDocument();
    expect(screen.queryByText('Paid access confirmed by the server.')).not.toBeInTheDocument();
    client.standing = vi.fn(async () => standingFixture({ state: 'paid', reminderDays: null }));
    await user.click(screen.getByRole('button', { name: 'Refresh standing' }));
    await screen.findByText('Paid access confirmed by the server.');
  });
  it('drops trial data and payment controls at trial end even when snapshot validity is longer', async () => {
    vi.useFakeTimers();
    const client = fakeSignupPort();
    client.standing = vi.fn(async () => standingFixture({ trialEndsAt: '2026-12-22T12:00:01Z' }));
    render(<TrialStandingBanner client={client} />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByRole('button', { name: 'Pay early' })).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(1001);
    });
    expect(screen.queryByRole('button', { name: 'Pay early' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Free trial:/)).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Current access and price are unavailable');
  });
  it('a failed reload clears a stale price; restrictions never offer payment as a lift', async () => {
    const user = userEvent.setup();
    const client = fakeSignupPort();
    client.standing = vi.fn(async () =>
      standingFixture({ state: 'restricted', reminderDays: null })
    );
    render(<TrialStandingBanner client={client} />);
    await screen.findByText(/School access is restricted/);
    expect(screen.queryByRole('button', { name: /Pay/ })).not.toBeInTheDocument();
    vi.mocked(client.standing).mockRejectedValueOnce(new Error('offline'));
    await user.click(screen.getByRole('button', { name: 'Refresh standing' }));
    await screen.findByText(/Current access and price are unavailable/);
    expect(screen.queryByText(/KES 8000/)).not.toBeInTheDocument();
  });
  it('unknown payment and export failure stay honest and reuse their intents', async () => {
    const user = userEvent.setup();
    const client = fakeSignupPort();
    client.pay = vi.fn(async () => {
      throw new Error('lost response');
    });
    client.requestExport = vi.fn(async () => {
      throw new Error('offline');
    });
    render(<TrialStandingBanner client={client} />);
    await user.click(await screen.findByRole('button', { name: 'Pay early' }));
    await screen.findByText(/Payment result is unknown/);
    await user.click(screen.getByRole('button', { name: 'Pay early' }));
    await waitFor(() => expect(client.pay).toHaveBeenCalledTimes(2));
    expect(vi.mocked(client.pay).mock.calls[0][1]).toBe(vi.mocked(client.pay).mock.calls[1][1]);
    await user.click(screen.getByRole('button', { name: 'Export data' }));
    await screen.findByText(/Export could not be confirmed/);
    await user.click(screen.getByRole('button', { name: 'Export data' }));
    await waitFor(() => expect(client.requestExport).toHaveBeenCalledTimes(2));
    expect(vi.mocked(client.requestExport).mock.calls[0][0]).toBe(
      vi.mocked(client.requestExport).mock.calls[1][0]
    );
  });
  it('late standing from an earlier school is invisible after client replacement', async () => {
    const pending = deferred<SchoolStanding>();
    const old = fakeSignupPort();
    old.standing = vi.fn(() => pending.promise);
    const next = fakeSignupPort();
    next.standing = vi.fn(async () =>
      standingFixture({ quote: null, state: 'restricted', reminderDays: null })
    );
    const { rerender } = render(<TrialStandingBanner client={old} />);
    rerender(<TrialStandingBanner client={next} />);
    await screen.findByText(/School access is restricted/);
    await act(async () => {
      pending.resolve(standingFixture());
    });
    expect(screen.queryByText(/Free trial:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/KES 8000/)).not.toBeInTheDocument();
  });
});
