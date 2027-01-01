import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { runAxe } from '@/tests/setup/axe-helper';
import type { SignupQuote } from '@/lib/api/self-signup/contract';
import { deferred, fakeSignupPort, quoteFixture } from '@/lib/api/self-signup/fixtures.test-helper';
import { CustomPlanStep } from '@/components/onboarding/CustomPlanStep';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
describe('data-backed all-module onboarding quote', () => {
  it('reads country/count quote without computing prices, is axe clean and keyboard usable', async () => {
    const user = userEvent.setup();
    const client = fakeSignupPort();
    const onNext = vi.fn();
    client.quote = vi.fn(async () =>
      quoteFixture({
        currency: 'USD',
        country: 'UG',
        total: '64.000000',
        minimum: '60',
        unitPrice: '0.80',
        subtotal: '64.000000',
      })
    );
    const { container } = render(
      <CustomPlanStep
        client={client}
        country="UG"
        expectedStudents={80}
        onNext={onNext}
        onBack={vi.fn()}
      />
    );
    await screen.findByText('USD 64.000000 per term, prepaid');
    expect(client.quote).toHaveBeenCalledWith({ country: 'UG', expectedStudents: 80 });
    expect(screen.queryByText(/Base Platform Fee/)).not.toBeInTheDocument();
    expect((await runAxe(container)).violations).toEqual([]);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Back' })).toHaveFocus();
    await user.tab();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Continue' })).toHaveFocus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(onNext).toHaveBeenCalledOnce());
    expect(onNext).toHaveBeenCalledWith(await vi.mocked(client.quote).mock.results[0].value);
  });
  it('empty or unjoined price list refuses without a fallback', async () => {
    const { container } = render(<CustomPlanStep onNext={vi.fn()} onBack={vi.fn()} />);
    await screen.findByText(/Pricing is not available until a published price list/);
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    expect((await runAxe(container)).violations).toEqual([]);
  });
  it('rejects cross-country or wrong-count prices', async () => {
    const client = fakeSignupPort();
    client.quote = vi.fn(async () => quoteFixture({ country: 'US', quantity: 81 }));
    render(
      <CustomPlanStep
        client={client}
        country="KE"
        expectedStudents={80}
        onNext={vi.fn()}
        onBack={vi.fn()}
      />
    );
    await screen.findByText(/The quote could not be confirmed/);
    expect(screen.queryByText(/KES 8000/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  });
  it('changed quote must be reviewed and confirmed again before handoff', async () => {
    const user = userEvent.setup();
    const client = fakeSignupPort();
    const onNext = vi.fn();
    vi.mocked(client.quote)
      .mockResolvedValueOnce(quoteFixture())
      .mockResolvedValue(
        quoteFixture({ quoteId: 'quote-2', priceVersion: 'price-2', total: '9000' })
      );
    render(
      <CustomPlanStep
        client={client}
        country="KE"
        expectedStudents={80}
        onNext={onNext}
        onBack={vi.fn()}
      />
    );
    await user.click(await screen.findByRole('button', { name: 'Continue' }));
    await screen.findByText(/The quote could not be confirmed or has changed/);
    expect(onNext).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() =>
      expect(onNext).toHaveBeenCalledWith(
        expect.objectContaining({ quoteId: 'quote-2', priceVersion: 'price-2', total: '9000' })
      )
    );
  });
  it('does not extend an expiring quote from the browser wall clock', async () => {
    vi.useFakeTimers();
    const client = fakeSignupPort();
    client.quote = vi.fn(async () => quoteFixture({ expiresAt: '2026-12-22T12:00:01Z' }));
    render(
      <CustomPlanStep
        client={client}
        country="KE"
        expectedStudents={80}
        onNext={vi.fn()}
        onBack={vi.fn()}
      />
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByText('KES 8000.00 per term, prepaid')).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(1001);
    });
    expect(screen.queryByText('KES 8000.00 per term, prepaid')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  });
  it('new school input hides old quote while loading and ignores a late earlier response', async () => {
    const pending = deferred<SignupQuote | null>();
    const client = fakeSignupPort();
    vi.mocked(client.quote)
      .mockImplementationOnce(() => pending.promise)
      .mockResolvedValue(
        quoteFixture({ country: 'US', currency: 'USD', total: '160', period: 'month' })
      );
    const { rerender } = render(
      <CustomPlanStep
        client={client}
        country="KE"
        expectedStudents={80}
        onNext={vi.fn()}
        onBack={vi.fn()}
      />
    );
    rerender(
      <CustomPlanStep
        client={client}
        country="US"
        expectedStudents={80}
        onNext={vi.fn()}
        onBack={vi.fn()}
      />
    );
    await screen.findByText('USD 160 per month, prepaid');
    await act(async () => {
      pending.resolve(quoteFixture());
    });
    expect(screen.queryByText(/KES 8000/)).not.toBeInTheDocument();
  });
  it('does not hand a previous school quote to navigation after input changes mid-confirmation', async () => {
    const user = userEvent.setup();
    const client = fakeSignupPort();
    const onNext = vi.fn();
    const pending = deferred<SignupQuote | null>();
    vi.mocked(client.quote)
      .mockResolvedValueOnce(quoteFixture())
      .mockImplementationOnce(() => pending.promise)
      .mockResolvedValue(quoteFixture({ country: 'US' }));
    const { rerender } = render(
      <CustomPlanStep
        client={client}
        country="KE"
        expectedStudents={80}
        onNext={onNext}
        onBack={vi.fn()}
      />
    );
    await user.click(await screen.findByRole('button', { name: 'Continue' }));
    rerender(
      <CustomPlanStep
        client={client}
        country="US"
        expectedStudents={80}
        onNext={onNext}
        onBack={vi.fn()}
      />
    );
    await screen.findByText('80 expected students in US');
    await act(async () => {
      pending.resolve(quoteFixture());
    });
    expect(onNext).not.toHaveBeenCalled();
  });
  it('load and handoff errors remain retryable, never fabricate success', async () => {
    const user = userEvent.setup();
    const client = fakeSignupPort();
    vi.mocked(client.quote).mockRejectedValueOnce(new Error('offline'));
    const onNext = vi.fn(async () => {
      throw new Error('refused');
    });
    render(
      <CustomPlanStep
        client={client}
        country="KE"
        expectedStudents={80}
        onNext={onNext}
        onBack={vi.fn()}
      />
    );
    await screen.findByText(/The quote could not be confirmed/);
    await user.click(screen.getByRole('button', { name: 'Reload price list' }));
    await screen.findByText('KES 8000.00 per term, prepaid');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await screen.findByText(/The quote could not be confirmed/);
    expect(onNext).toHaveBeenCalledOnce();
  });
});
