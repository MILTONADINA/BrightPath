import { promises as dns } from 'node:dns';
import axios from 'axios';
import {
  raiseMomoRequestToPay,
  type MomoRequestToPayArgs,
} from './momo-request-to-pay.helper';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

const args: MomoRequestToPayArgs = {
  collectionUrl: 'https://provider.example/request-to-pay',
  apiKey: 'key-W007',
  amount: 2500,
  currency: 'UGX',
  phone: '+256700000000',
  reference: 'stable-provider-reference-W007',
};

describe('raiseMomoRequestToPay provider outcome boundary', () => {
  // INV-SEC-081: collection_url egress resolves DNS first; answer with a
  // public address so these specs exercise the provider contract offline.
  beforeEach(() => {
    jest
      .spyOn(dns, 'lookup')
      .mockResolvedValue([{ address: '93.184.216.34', family: 4 }] as never);
  });

  afterEach(() => jest.clearAllMocks());

  it('preserves an ambiguous post-send timeout as unknown for reconciliation', async () => {
    const timeout = Object.assign(new Error('timeout'), {
      isAxiosError: true,
      code: 'ECONNABORTED',
    });
    mockedAxios.post.mockRejectedValueOnce(timeout);
    mockedAxios.isAxiosError.mockReturnValueOnce(true);

    await expect(raiseMomoRequestToPay(args)).resolves.toEqual({
      reference: 'stable-provider-reference-W007',
      providerOutcome: 'unknown',
    });
    expect(mockedAxios.post).toHaveBeenCalledTimes(1);
  });

  it('preserves a definite provider rejection as a failure', async () => {
    const rejected = Object.assign(new Error('invalid request'), {
      isAxiosError: true,
      response: { status: 400 },
    });
    mockedAxios.post.mockRejectedValueOnce(rejected);
    mockedAxios.isAxiosError.mockReturnValueOnce(true);

    await expect(raiseMomoRequestToPay(args)).rejects.toBe(rejected);
  });

  it.each([500, 502, 503])(
    'preserves a response-bearing %s after provider commit as unknown',
    async (status) => {
      const ambiguous = Object.assign(new Error('provider unavailable'), {
        isAxiosError: true,
        response: { status },
      });
      mockedAxios.post.mockRejectedValueOnce(ambiguous);
      mockedAxios.isAxiosError.mockReturnValueOnce(true);

      await expect(raiseMomoRequestToPay(args)).resolves.toEqual({
        reference: 'stable-provider-reference-W007',
        providerOutcome: 'unknown',
      });
    },
  );

  it('returns the provider transaction on a confirmed acceptance', async () => {
    mockedAxios.post.mockResolvedValueOnce({
      data: { transactionId: 'provider-transaction-W007' },
    });

    const result = await raiseMomoRequestToPay(args);

    expect(result).toEqual({
      transactionId: 'provider-transaction-W007',
      providerOutcome: 'accepted',
    });
    expect(result.transactionId).toBeTruthy();
  });
});
