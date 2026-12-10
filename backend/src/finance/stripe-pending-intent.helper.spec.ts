import axios from 'axios';
import { fetchStripePendingIntent } from './stripe-pending-intent.helper';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('fetchStripePendingIntent', () => {
  const logger = { warn: jest.fn() };
  const expected = {
    invoiceId: 'invoice-1',
    amountMinor: 5000,
    currency: 'KES',
    livemode: false,
  };
  const coherent = {
    id: 'pi-existing',
    amount: 5000,
    currency: 'kes',
    livemode: false,
    metadata: { invoice_id: 'invoice-1' },
  };

  beforeEach(() => jest.resetAllMocks());

  it('returns the existing intent using authenticated, bounded I/O', async () => {
    mockedAxios.get.mockResolvedValue({
      data: { ...coherent, client_secret: 'secret-existing' },
    });

    await expect(
      fetchStripePendingIntent('stripe-key', 'pi-existing', expected, logger),
    ).resolves.toEqual({
      clientSecret: 'secret-existing',
      paymentIntentId: 'pi-existing',
    });
    expect(mockedAxios.get).toHaveBeenCalledWith(
      'https://api.stripe.com/v1/payment_intents/pi-existing',
      {
        headers: { Authorization: 'Bearer stripe-key' },
        timeout: 15000,
        signal: expect.any(AbortSignal),
      },
    );
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it.each([
    { ...coherent },
    { ...coherent, id: undefined, client_secret: 'secret-existing' },
  ])('fails closed on incomplete Stripe intent data %#', async (data) => {
    mockedAxios.get.mockResolvedValue({ data });

    await expect(
      fetchStripePendingIntent('stripe-key', 'pi-existing', expected, logger),
    ).resolves.toEqual({ clientSecret: '', paymentIntentId: '' });
  });

  it('warns and blocks a fresh reservation when Stripe cannot be reached', async () => {
    mockedAxios.get.mockRejectedValue(new Error('network down'));

    await expect(
      fetchStripePendingIntent('stripe-key', 'pi-existing', expected, logger),
    ).resolves.toEqual({ clientSecret: '', paymentIntentId: '' });
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('network down'),
    );
  });

  it('permits a fresh reservation only after Stripe confirms cancellation', async () => {
    mockedAxios.get.mockResolvedValue({
      data: { ...coherent, status: 'canceled' },
    });

    const close = jest.fn().mockResolvedValue(undefined);
    await expect(
      fetchStripePendingIntent(
        'stripe-key',
        'pi-existing',
        expected,
        logger,
        close,
      ),
    ).resolves.toBeNull();
    expect(close).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['id', { id: 'pi-other' }],
    ['amount', { amount: 4999 }],
    ['currency', { currency: 'usd' }],
    ['invoice', { metadata: { invoice_id: 'invoice-other' } }],
    ['livemode', { livemode: true }],
  ])('fails closed on contradictory provider %s', async (_label, mutation) => {
    const close = jest.fn();
    mockedAxios.get.mockResolvedValue({
      data: { ...coherent, client_secret: 'secret', ...mutation },
    });
    await expect(
      fetchStripePendingIntent(
        'stripe-key',
        'pi-existing',
        expected,
        logger,
        close,
      ),
    ).resolves.toEqual({ clientSecret: '', paymentIntentId: '' });
    expect(close).not.toHaveBeenCalled();
  });

  it('does not close a wrong-id canceled response', async () => {
    const close = jest.fn();
    mockedAxios.get.mockResolvedValue({
      data: { ...coherent, id: 'pi-other', status: 'canceled' },
    });
    await expect(
      fetchStripePendingIntent(
        'stripe-key',
        'pi-existing',
        expected,
        logger,
        close,
      ),
    ).resolves.toEqual({ clientSecret: '', paymentIntentId: '' });
    expect(close).not.toHaveBeenCalled();
  });
});
