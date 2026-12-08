import { EventEmitter } from 'node:events';
import {
  providerEgressGet,
  type EgressTransport,
} from './provider-egress.helper';

const publicAnswers = [{ address: '93.184.216.34', family: 4 }];

describe('CTO-EGRESS-CONNTEST-BUDGET-001 buffered GET budget', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it.each([8000, undefined])(
    'bounds DNS before a socket opens (timeoutMs=%s)',
    async (timeoutMs) => {
      let finishDns!: (answers: typeof publicAnswers) => void;
      const dns = new Promise<typeof publicAnswers>((resolve) => {
        finishDns = resolve;
      });
      const transport = jest.fn<
        ReturnType<EgressTransport>,
        Parameters<EgressTransport>
      >();
      const budget = timeoutMs ?? 10000;
      let failure: unknown;
      const pending = providerEgressGet(
        'https://gateway.example/status',
        { headers: {}, timeoutMs },
        () => dns,
        transport,
      ).catch((error: unknown) => {
        failure = error;
      });
      try {
        await jest.advanceTimersByTimeAsync(budget - 1);
        expect(failure).toBeUndefined();
        expect(transport).not.toHaveBeenCalled();
        await jest.advanceTimersByTimeAsync(1);
        expect(failure).toMatchObject({ name: 'ProviderEgressTimeoutError' });
      } finally {
        finishDns(publicAnswers);
        await jest.advanceTimersByTimeAsync(0);
        await pending;
      }
      expect(transport).not.toHaveBeenCalled();
      expect(jest.getTimerCount()).toBe(0);
    },
  );

  it.each([8000, undefined])(
    'destroys a trickling response at the exact budget (timeoutMs=%s)',
    async (timeoutMs) => {
      const budget = timeoutMs ?? 10000;
      let interval: ReturnType<typeof setInterval> | undefined;
      let finish = () => undefined;
      const destroy = jest.fn();
      const transport: EgressTransport = (options, respond) => {
        expect(options.timeout).toBe(budget);
        const res = Object.assign(new EventEmitter(), {
          statusCode: 200,
          resume: () => undefined,
        });
        finish = () => {
          clearInterval(interval);
          res.emit('end');
        };
        const req = Object.assign(new EventEmitter(), {
          destroy(error?: Error) {
            destroy(error);
            clearInterval(interval);
            req.emit('error', error);
          },
          end() {
            respond(res);
            interval = setInterval(
              () => res.emit('data', Buffer.from(' ')),
              1000,
            );
          },
        });
        return req;
      };
      let failure: unknown;
      let settled = false;
      const pending = providerEgressGet(
        'https://gateway.example/status',
        { headers: {}, timeoutMs },
        async () => publicAnswers,
        transport,
      )
        .catch((error: unknown) => {
          failure = error;
        })
        .finally(() => {
          settled = true;
        });
      try {
        await jest.advanceTimersByTimeAsync(budget - 1);
        expect(settled).toBe(false);
        expect(destroy).not.toHaveBeenCalled();
        await jest.advanceTimersByTimeAsync(1);
        expect(settled).toBe(true);
        expect(failure).toMatchObject({ name: 'ProviderEgressTimeoutError' });
        expect(destroy).toHaveBeenCalledTimes(1);
      } finally {
        finish();
        await pending;
      }
      expect(jest.getTimerCount()).toBe(0);
    },
  );
});
