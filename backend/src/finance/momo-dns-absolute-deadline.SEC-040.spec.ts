import { promises as dns } from 'node:dns';
import axios, { type AxiosRequestConfig } from 'axios';
import { ProviderEgressTimeoutError } from '../common/provider-egress-deadline.helper';
import { raiseMomoRequestToPay } from './momo-request-to-pay.helper';

jest.mock('axios');
const post = jest.mocked(axios.post);
const args = {
  apiKey: 'test-key-1',
  amount: '25.00',
  currency: 'KES',
  phone: '254700000001',
  reference: 'test-reference-1',
};

type Answers = Array<{ address: string; family: number }>;
function slowResolver() {
  let answer: (answers: Answers) => void = () => {
    throw new Error('Resolver has not started');
  };
  const pending = new Promise<Answers>((resolve) => {
    answer = resolve;
  });
  const lookup = jest.spyOn(dns, 'lookup').mockImplementation(() => pending);
  return {
    lookup,
    answer: () => answer([{ address: '93.184.216.34', family: 4 }]),
  };
}

// SEC-040 / INV-SEC-125: real DNS vetting, one budget, both initiation rails.
// No fix is needed if these pass on the base; mutations must make them fail.
describe.each(['mtn', 'airtel'])('%s SEC-040 DNS deadline', (provider) => {
  const request = {
    ...args,
    collectionUrl: `https://${provider}.example/request-to-pay`,
  };

  beforeEach(() => {
    jest.useFakeTimers();
    post.mockReset();
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('rejects stalled DNS at 15000ms and cannot dispatch its late answer', async () => {
    const resolver = slowResolver();
    let failure: unknown;
    const pending = raiseMomoRequestToPay(request).catch((error: unknown) => {
      failure = error;
    });
    expect(resolver.lookup).toHaveBeenCalledWith(`${provider}.example`, {
      all: true,
      verbatim: true,
    });
    await jest.advanceTimersByTimeAsync(14999);
    expect(failure).toBeUndefined();
    expect(post).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    expect(failure).toBeInstanceOf(ProviderEgressTimeoutError);
    await pending;
    expect(post).not.toHaveBeenCalled();
    resolver.answer();
    await jest.advanceTimersByTimeAsync(15000);
    expect(post).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
  }, 1900);

  it('gives the POST only the 100ms left after 14900ms of DNS', async () => {
    const resolver = slowResolver();
    let signal: AxiosRequestConfig['signal'];
    post.mockImplementation((_url, _body, config?: AxiosRequestConfig) => {
      signal = config?.signal;
      // Even an adapter that ignores cancellation cannot extend the deadline.
      return new Promise<never>(() => undefined);
    });
    let result: Awaited<ReturnType<typeof raiseMomoRequestToPay>> | undefined;
    const pending = raiseMomoRequestToPay(request).then((value) => {
      result = value;
    });
    await jest.advanceTimersByTimeAsync(14900);
    expect(post).not.toHaveBeenCalled();
    resolver.answer();
    await jest.advanceTimersByTimeAsync(0);
    expect(post).toHaveBeenCalledTimes(1);
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal?.aborted).toBe(false);
    await jest.advanceTimersByTimeAsync(99);
    expect(result).toBeUndefined();
    expect(signal?.aborted).toBe(false);
    await jest.advanceTimersByTimeAsync(1);
    expect(signal?.aborted).toBe(true);
    expect(result).toEqual({
      reference: args.reference,
      providerOutcome: 'unknown',
    });
    await pending;
    expect(post).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(0);
  }, 1900);
});
