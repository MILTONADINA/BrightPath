import { promises as dns, type LookupAddress } from 'node:dns';
import axios from 'axios';
import { Agent } from 'node:https';
import { ProviderEgressTimeoutError } from './provider-egress.helper';
import {
  raiseMomoRequestToPay,
  type MomoRequestToPayArgs,
} from './momo-request-to-pay.helper';

jest.mock('node:dns', () => ({ promises: { lookup: jest.fn() } }));
jest.mock('axios');
const lookup = dns.lookup as jest.Mock;
const post = jest.mocked(axios.post);
const args: MomoRequestToPayArgs = {
  collectionUrl: 'https://provider.example/request-to-pay',
  apiKey: 'synthetic-u1-key',
  amount: '2500',
  currency: 'UGX',
  phone: '+256700000000',
  reference: 'u1-stable-intent',
};

// Exercise real destination vetting. Only DNS and the downstream POST are
// synthetic; no provider request is made, even during failure cleanup.
describe('U1 MoMo absolute deadline includes pre-POST DNS', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('U1 bounds a DNS lookup that outlives the 15-second POST timeout', async () => {
    let answer: (rows: LookupAddress[]) => void = () => {
      throw new Error('DNS resolver was not entered');
    };
    lookup.mockImplementation(
      () => new Promise<LookupAddress[]>((resolve) => (answer = resolve)),
    );
    let settled = false;
    const refused = jest.fn();
    const pending = raiseMomoRequestToPay(args).then(
      () => {
        settled = true;
      },
      (error: unknown) => {
        settled = true;
        refused(error);
      },
    );
    try {
      expect(lookup).toHaveBeenCalledWith('provider.example', {
        all: true,
        verbatim: true,
      });
      await jest.advanceTimersByTimeAsync(15001);
      expect(post).not.toHaveBeenCalled();
      expect({ settled }).toEqual({ settled: true });
      expect(refused).toHaveBeenCalledWith(
        expect.any(ProviderEgressTimeoutError),
      );
    } finally {
      // Release the unresolved DNS await after the assertion, then await all
      // work. An empty answer is refused by the real egress guard before POST.
      answer([]);
      await pending;
      expect(post).not.toHaveBeenCalled();
      expect(jest.getTimerCount()).toBe(0);
    }
  });

  it('control: finite public DNS reaches one pinned, non-redirecting POST', async () => {
    const destroy = jest.spyOn(Agent.prototype, 'destroy');
    lookup.mockResolvedValue([{ address: '93.184.216.34', family: 4 }]);
    post.mockResolvedValue({ data: { transactionId: 'u1-accepted' } });
    await expect(raiseMomoRequestToPay(args)).resolves.toEqual({
      transactionId: 'u1-accepted',
      providerOutcome: 'accepted',
    });
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith(
      args.collectionUrl,
      expect.any(Object),
      expect.objectContaining({
        timeout: 15000,
        maxRedirects: 0,
        proxy: false,
        httpsAgent: expect.any(Object),
      }),
    );
    expect(jest.getTimerCount()).toBe(0);
    expect(destroy).toHaveBeenCalledTimes(1);
  });

  it('U1 never starts a POST after a late public DNS answer', async () => {
    let answer: (rows: LookupAddress[]) => void = () => {
      throw new Error('DNS resolver was not entered');
    };
    lookup.mockImplementation(
      () => new Promise<LookupAddress[]>((resolve) => (answer = resolve)),
    );
    post.mockResolvedValue({ data: { transactionId: 'too-late' } });
    const outcome = jest.fn();
    const pending = raiseMomoRequestToPay(args).then(outcome, outcome);
    try {
      await jest.advanceTimersByTimeAsync(15000);
      expect(outcome).toHaveBeenCalledWith(expect.any(Error));
    } finally {
      answer([{ address: '93.184.216.34', family: 4 }]);
      await pending;
      await jest.advanceTimersByTimeAsync(0);
      expect(post).not.toHaveBeenCalled();
      expect(jest.getTimerCount()).toBe(0);
    }
  });

  it.each([0, 9000])(
    'U1 aborts a pending POST at the original deadline after %i ms DNS, preserving unknown',
    async (dnsDelay) => {
      const destroy = jest.spyOn(Agent.prototype, 'destroy');
      lookup.mockImplementation(
        () =>
          new Promise<LookupAddress[]>((resolve) => {
            setTimeout(
              () => resolve([{ address: '93.184.216.34', family: 4 }]),
              dnsDelay,
            );
          }),
      );
      let finish = () => {};
      post.mockImplementation(
        () =>
          new Promise((resolve) => {
            finish = () =>
              resolve({ data: { transactionId: 'late-response' } });
          }),
      );
      const outcome = jest.fn();
      const pending = raiseMomoRequestToPay(args).then(outcome, outcome);
      try {
        await jest.advanceTimersByTimeAsync(14999);
        expect(post).toHaveBeenCalledTimes(1);
        expect(outcome).not.toHaveBeenCalled();
        await jest.advanceTimersByTimeAsync(1);
        expect(outcome).toHaveBeenCalledWith({
          reference: args.reference,
          providerOutcome: 'unknown',
        });
        expect(post.mock.calls[0][2]?.signal?.aborted).toBe(true);
        expect(destroy).toHaveBeenCalled();
      } finally {
        finish();
        await pending;
        expect(jest.getTimerCount()).toBe(0);
      }
    },
  );
});
