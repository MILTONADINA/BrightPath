import { EventEmitter } from 'node:events';
import type { RequestOptions } from 'node:https';
import {
  queryAirtelWithConfig,
  queryMtnWithConfig,
} from './payment-provider-query-http.helper';
import type * as Egress from './provider-egress.helper';

// INV-VERIFY-013 sibling sweep of 500838a621 (import deadline): these two
// collection_url query paths still import the inactivity-only transport.
// As in import.processor.egress.spec.ts, DNS/socket seams are synthetic but
// destination vetting, pinned request construction and body buffering are real.
const wire: {
  trickle: boolean;
  calls: RequestOptions[];
  destroyed: Error[];
  close: Array<() => void>;
} = { trickle: false, calls: [], destroyed: [], close: [] };

jest.mock('./provider-egress.helper', () => {
  const actual = jest.requireActual<typeof Egress>('./provider-egress.helper');
  return {
    ...actual,
    providerEgressGet: (
      url: string,
      init: Parameters<typeof actual.providerEgressGet>[1],
    ) =>
      actual.providerEgressGet(
        url,
        init,
        async () => [{ address: '93.184.216.34', family: 4 }],
        (options, respond) => {
          wire.calls.push(options);
          const res = Object.assign(new EventEmitter(), {
            statusCode: 200,
            resume: () => undefined,
          });
          let interval: ReturnType<typeof setInterval> | undefined;
          const finish = () => {
            clearInterval(interval);
            res.emit('data', Buffer.from('{"status":"PENDING"}'));
            res.emit('end');
          };
          const req = Object.assign(new EventEmitter(), {
            destroy(error?: Error) {
              clearInterval(interval);
              if (error) wire.destroyed.push(error);
              req.emit('error', error);
            },
            end() {
              respond(res);
              if (!wire.trickle) {
                finish();
                return;
              }
              // A byte every second keeps an 8-second idle timeout alive.
              interval = setInterval(
                () => res.emit('data', Buffer.from(' ')),
                1000,
              );
              wire.close.push(finish);
            },
          });
          return req;
        },
      ),
  };
});

const providers = [
  ['MTN', queryMtnWithConfig],
  ['Airtel', queryAirtelWithConfig],
] as const;
const config = {
  environment: 'sandbox',
  collection_url: 'https://synthetic-gateway.example/status',
  api_key: 'synthetic-provider-fixture',
};

describe('B60-R3 payment-query siblings have an absolute egress deadline', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    wire.trickle = false;
    wire.calls = [];
    wire.destroyed = [];
    wire.close = [];
  });
  afterEach(() => {
    wire.close.forEach((close) => close());
    jest.useRealTimers();
  });

  it.each(providers)(
    'B60-R3: %s must end a trickling tenant gateway request within its 8-second bound',
    async (_provider, query) => {
      wire.trickle = true;
      let settled = false;
      const pending = query('synthetic-reference', config).then(
        () => {
          settled = true;
        },
        () => {
          settled = true;
        },
      );
      try {
        await jest.advanceTimersByTimeAsync(16000);
        expect(wire.calls).toHaveLength(1);
        expect(wire.calls[0].timeout).toBe(8000);
        expect({ settled, destroyed: wire.destroyed.length > 0 }).toEqual({
          settled: true,
          destroyed: true,
        });
      } finally {
        // Never leave a hung promise or timer behind when the expected RED
        // assertion fires. Cleanup is a simulated remote end, not a real call.
        wire.close.forEach((close) => close());
        wire.close = [];
        await pending;
      }
    },
  );

  it.each(providers)(
    'B60-R3 control: %s completes a finite response through the real egress guard',
    async (_provider, query) => {
      await expect(query('synthetic-reference', config)).resolves.toEqual({
        status: 'pending',
        provider_reference: 'synthetic-reference',
      });
      expect(wire.calls).toHaveLength(1);
      expect(wire.destroyed).toEqual([]);
      expect(jest.getTimerCount()).toBe(0);
    },
  );
});
