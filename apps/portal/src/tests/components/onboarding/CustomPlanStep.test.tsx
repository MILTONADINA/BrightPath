import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CustomPlanStep } from '@/components/onboarding/CustomPlanStep';
import { deferred, fakeSignupPort, quoteFixture } from '@/lib/api/self-signup/fixtures.test-helper';
import type { SignupQuote } from '@/lib/api/self-signup/contract';

afterEach(cleanup);

function renderQuote() {
  const client = fakeSignupPort();
  const onNext = vi.fn();
  const onBack = vi.fn();
  render(<CustomPlanStep client={client} country="KE" expectedStudents={80} onNext={onNext} onBack={onBack} />);
  return { client, onNext, onBack };
}

describe('CustomPlanStep server-quote contract (legacy assertion migration)', () => {
  it('S01 renders the all-module heading instead of a custom-plan builder', async () => {
    renderQuote();
    // Replaces: getByText('Build Your Custom Plan').
    expect(await screen.findByRole('heading', { name: 'All modules included' })).toBeInTheDocument();
  });

  it('S02 renders versioned pricing instead of a Features card', async () => {
    renderQuote();
    // Replaces: getByText('Features').
    expect(await screen.findByText('Price version: price-1; region map: region-1')).toBeInTheDocument();
  });

  it('S03 renders the quoted count and country instead of Capacity & Limits', async () => {
    renderQuote();
    // Replaces: getByText('Capacity & Limits').
    expect(await screen.findByText('80 expected students in KE')).toBeInTheDocument();
  });

  it('S04 renders the real server price summary, not a mocked estimate', async () => {
    renderQuote();
    // Replaces: getByTestId('price-summary').
    expect(await screen.findByLabelText('Server price list quote')).toBeInTheDocument();
  });

  it('S05 renders Back while the price list loads', () => {
    renderQuote();
    // Preserves the Back assertion using its accessible role.
    expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument();
  });

  it('S06 enables Continue only after a server quote arrives, not payment details', async () => {
    const pending = deferred<SignupQuote | null>();
    const client = fakeSignupPort();
    vi.mocked(client.quote).mockReturnValue(pending.promise);
    render(<CustomPlanStep client={client} country="KE" expectedStudents={80} onNext={vi.fn()} onBack={vi.fn()} />);
    // Replaces: getByText('Continue to Payment').
    expect(screen.getByRole('button', { name: 'Continue' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    pending.resolve(quoteFixture());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled());
  });

  it('S07 calls onBack when Back is activated by keyboard', async () => {
    const user = userEvent.setup();
    const { onBack } = renderQuote();
    await screen.findByLabelText('Server price list quote');
    await user.tab();
    await user.keyboard('{Enter}');
    // Preserves: expect(onBack).toHaveBeenCalled().
    expect(onBack).toHaveBeenCalledOnce();
  });

  it('S08 calls onNext with the independently confirmed quote, not a local config', async () => {
    const user = userEvent.setup();
    const { client, onNext } = renderQuote();
    await screen.findByLabelText('Server price list quote');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    // Replaces: expect(onNext).toHaveBeenCalled() with exact server-contract handoff.
    await waitFor(() => expect(onNext).toHaveBeenCalledExactlyOnceWith(quoteFixture()));
    expect(client.quote).toHaveBeenCalledTimes(2);
    expect(client.quote).toHaveBeenNthCalledWith(2, { country: 'KE', expectedStudents: 80 });
  });

  it('S09 includes core and every other module without optional paid toggles', async () => {
    renderQuote();
    // Replaces: coreCheckbox.checked === true.
    expect(await screen.findByRole('heading', { name: 'All modules included' })).toBeInTheDocument();
    // Replaces: coreCheckbox.disabled === true; no client toggle changes entitlement.
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('S10 renders the server SMS allowance instead of an unchecked SMS upsell', async () => {
    renderQuote();
    // Replaces: smsCheckbox.checked === false.
    expect(await screen.findByText('Trial: 30 days; SMS allowance: 12. Additional SMS is charged at cost.')).toBeInTheDocument();
  });

  it('S11 renders the published rate and minimum instead of a fixed base fee', async () => {
    renderQuote();
    // Replaces: /Base platform fee: 2,000 KES\/month/.
    expect(await screen.findByText('Per student: KES 100.00; minimum: KES 7500.00 per term')).toBeInTheDocument();
    expect(screen.queryByText(/Base platform fee/i)).not.toBeInTheDocument();
  });

  it('S12 sends expected students to the quote port instead of editing seat capacity', async () => {
    const { client } = renderQuote();
    await screen.findByLabelText('Server price list quote');
    // Replaces: getByTestId('input-max_seats').
    expect(client.quote).toHaveBeenCalledExactlyOnceWith({ country: 'KE', expectedStudents: 80 });
  });

  it('S13 renders server-priced subtotal instead of a locally priced storage input', async () => {
    renderQuote();
    // Replaces: getByTestId('input-storage_gb').
    expect(await screen.findByText('Subtotal: KES 8000.00')).toBeInTheDocument();
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
  });

  it('S14 requires a published quote instead of inviting module selection', async () => {
    const onNext = vi.fn();
    render(<CustomPlanStep onNext={onNext} onBack={vi.fn()} />);
    // Replaces: getByText('Select the modules you need').
    expect(await screen.findByText('Pricing is not available until a published price list is supplied for this school.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    expect(onNext).not.toHaveBeenCalled();
  });
});