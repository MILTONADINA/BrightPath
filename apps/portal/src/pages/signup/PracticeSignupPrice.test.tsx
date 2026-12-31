import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import PracticePersonSignupPage from './PracticePersonSignupPage';

afterEach(() => vi.unstubAllGlobals());

const published = {
  status: 'published',
  trial_days: 21,
  price_list_version_id: 'list-1',
  region_map_version_id: 'map-1',
  countries: { KE: 'KENYA' },
  regions: { KENYA: { currency: 'KES', period: 'term', unit_minor: '1234500', minimum_minor: '100' } },
};
const reply = (price: unknown) => new Response(
  JSON.stringify({ stage: 'school_details', price }),
  { headers: { 'x-bp-csrf': 'a'.repeat(43) } },
);
function open(...replies: Response[]) {
  const transport = vi.fn<typeof fetch>();
  replies.forEach((value) => transport.mockResolvedValueOnce(value));
  vi.stubGlobal('fetch', transport);
  render(<PracticePersonSignupPage />);
  return transport;
}
const country = async (value: string) => fireEvent.change(
  await screen.findByLabelText(/^Country code/), { target: { value } },
);

describe('the published price before the school exists (P8-61)', () => {
  it('shows the price of the typed country and the trial length, before any school request', async () => {
    const transport = open(reply(published));
    expect(await screen.findByText('Enter your country code to see the price.')).toBeInTheDocument();
    await country('ke');
    expect(screen.getByText('KES 12,345.00 per active student each term.')).toBeInTheDocument();
    expect(screen.getByText('Minimum KES 1.00 each term.')).toBeInTheDocument();
    expect(screen.getByText('Free trial: 21 days.')).toBeInTheDocument();
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it.each(['ZZ', 'UG'])('states that no price covers %s, never zero', async (code) => {
    open(reply(published));
    await country(code);
    expect(screen.getByText('No published price covers this country.')).toBeInTheDocument();
    expect(screen.queryByText(/0\.00/)).not.toBeInTheDocument();
  });

  it('states that nothing is published', async () => {
    open(reply({ status: 'unpublished' }));
    expect(await screen.findByText('No price is published yet.')).toBeInTheDocument();
  });

  it('says a failed read could not load, and retries it', async () => {
    const transport = open(reply({ status: 'unreadable' }), reply(published));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    fireEvent.click(screen.getByRole('button', { name: 'Retry price' }));
    expect(await screen.findByText('Enter your country code to see the price.')).toBeInTheDocument();
    expect(transport.mock.calls[1][0]).toBe('/api/v1/practice/signup/resume');
  });
});
