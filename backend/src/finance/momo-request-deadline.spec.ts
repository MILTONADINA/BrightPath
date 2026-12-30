import { promises as dns } from 'node:dns';
import axios, { type AxiosRequestConfig } from 'axios';
import { ProviderEgressTimeoutError } from '../common/provider-egress-deadline.helper';
import { raiseMomoRequestToPay } from './momo-request-to-pay.helper';
import { tricklingProvider } from './provider-egress-trickle.spec-helper';

jest.mock('axios');
const post = jest.mocked(axios.post);
const args = {
  collectionUrl: 'https://provider.example/request-to-pay',
  apiKey: 'deadline-test-key',
  amount: '25.00',
  currency: 'KES',
  phone: '+254700000000',
  reference: 'deadline-reference',
};

describe('request-to-pay absolute deadline (egress caller sweep)', () => {
  let wire: ReturnType<typeof tricklingProvider>;
  beforeEach(() => {
    jest.useFakeTimers();
    wire = tricklingProvider();
    jest
      .spyOn(dns, 'lookup')
      .mockImplementation(async () => [
        { address: '93.184.216.34', family: 4 },
      ]);
    jest.mocked(axios.isAxiosError).mockReturnValue(false);
  });
  afterEach(() => {
    wire.cleanup();
    jest.restoreAllMocks();
    jest.clearAllMocks();
    jest.useRealTimers();
  });

  it.each(['mtn', 'airtel'])(
    'destroys a trickling %s POST and retains an unknown, reconcilable outcome',
    async (provider) => {
      post.mockImplementation(
        (_url, _body, config?: AxiosRequestConfig) =>
          new Promise<never>((_resolve, reject) => {
            const req = wire.transport(
              { timeout: config?.timeout },
              () => undefined,
            );
            req.on('error', reject);
            if (config?.signal instanceof AbortSignal) {
              const signal = config.signal;
              signal.addEventListener(
                'abort',
                () => {
                  req.destroy(
                    signal.reason instanceof Error ? signal.reason : undefined,
                  );
                },
                { once: true },
              );
            }
            req.end();
          }),
      );
      const pending = raiseMomoRequestToPay({
        ...args,
        collectionUrl: `https://${provider}.example/request-to-pay`,
      });
      await jest.advanceTimersByTimeAsync(14999);
      expect(wire.chunks).toHaveBeenCalledTimes(14);
      expect(wire.inactivity).not.toHaveBeenCalled();
      expect(wire.destroyed).toHaveLength(0);
      expect(wire.calls[0].timeout).toBe(15000);
      await jest.advanceTimersByTimeAsync(1);
      expect(wire.destroyed).toHaveLength(1);
      expect(wire.destroyed[0]).toBeInstanceOf(ProviderEgressTimeoutError);
      await expect(pending).resolves.toEqual({
        reference: args.reference,
        providerOutcome: 'unknown',
      });
      expect(jest.getTimerCount()).toBe(0);
    },
    1900,
  );

  it('expires during DNS with a typed timeout and never dispatches a late POST', async () => {
    let finishDns: (
      answers: Array<{ address: string; family: number }>,
    ) => void = () => {
      throw new Error('DNS was not started');
    };
    const answer = new Promise<Array<{ address: string; family: number }>>(
      (resolve) => {
        finishDns = resolve;
      },
    );
    jest.spyOn(dns, 'lookup').mockImplementation(() => answer);
    let failure: unknown;
    const pending = raiseMomoRequestToPay(args).catch((error: unknown) => {
      failure = error;
    });
    await jest.advanceTimersByTimeAsync(15000);
    expect(failure).toBeInstanceOf(ProviderEgressTimeoutError);
    await pending;
    finishDns([{ address: '93.184.216.34', family: 4 }]);
    await jest.advanceTimersByTimeAsync(0);
    expect(post).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
  }, 1900);

  it('clears the absolute timer on a confirmed acceptance', async () => {
    post.mockResolvedValueOnce({ data: { transactionId: 'deadline-tx' } });
    await expect(raiseMomoRequestToPay(args)).resolves.toEqual({
      transactionId: 'deadline-tx',
      providerOutcome: 'accepted',
    });
    expect(jest.getTimerCount()).toBe(0);
  }, 1900);
});
