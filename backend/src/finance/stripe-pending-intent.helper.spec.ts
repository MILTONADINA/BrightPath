import axios from 'axios';
import { fetchStripePendingIntent } from './stripe-pending-intent.helper';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('fetchStripePendingIntent', () => {
  const logger = { warn: jest.fn() };

  beforeEach(() => jest.resetAllMocks());

  it('returns the existing intent using authenticated, bounded I/O', async () => {
    mockedAxios.get.mockResolvedValue({
      data: { id: 'pi-existing', client_secret: 'secret-existing' },
    });

    await expect(
      fetchStripePendingIntent('stripe-key', 'pi-existing', logger),
    ).resolves.toEqual({
      clientSecret: 'secret-existing',
      paymentIntentId: 'pi-existing',
    });
    expect(mockedAxios.get).toHaveBeenCalledWith(
      'https://api.stripe.com/v1/payment_intents/pi-existing',
      {
        headers: { Authorization: 'Bearer stripe-key' },
        timeout: 15000,
      },
    );
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it.each([{ id: 'pi-existing' }, { client_secret: 'secret-existing' }])(
    'rejects incomplete Stripe intent data %#',
    async (data) => {
      mockedAxios.get.mockResolvedValue({ data });

      await expect(
        fetchStripePendingIntent('stripe-key', 'pi-existing', logger),
      ).resolves.toBeNull();
    },
  );

  it('warns and permits a fresh reservation when Stripe cannot be reached', async () => {
    mockedAxios.get.mockRejectedValue(new Error('network down'));

    await expect(
      fetchStripePendingIntent('stripe-key', 'pi-existing', logger),
    ).resolves.toBeNull();
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('network down'),
    );
  });
});
