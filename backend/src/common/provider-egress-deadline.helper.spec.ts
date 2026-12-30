import { EventEmitter } from 'node:events';
import {
  providerEgressGet,
  ProviderEgressTimeoutError,
} from './provider-egress-deadline.helper';
import type { EgressTransport } from '../finance/provider-egress.helper';

const resolver = async () => [{ address: '93.184.216.34', family: 4 }];
const init = { headers: {}, timeoutMs: 100, deadlineMs: 50, maxBytes: 4 };

describe('absolute provider egress deadline', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it.each(['end', 'error', 'request-error', 'redirect', 'oversize'])(
    'clears the deadline on %s',
    async (mode) => {
      const destroy = jest.fn();
      const transport: EgressTransport = (_options, respond) => {
        const req = Object.assign(new EventEmitter(), {
          destroy: (error?: Error) => {
            destroy(error);
            req.emit('error', error);
          },
          end: () => {
            if (mode === 'request-error') {
              req.emit('error', new Error('request failed'));
              return;
            }
            const res = Object.assign(new EventEmitter(), {
              statusCode: mode === 'redirect' ? 302 : 200,
              resume: jest.fn(),
            });
            respond(res);
            if (mode === 'error') res.emit('error', new Error('body failed'));
            else if (mode === 'oversize')
              res.emit('data', Buffer.from('12345'));
            else res.emit('end');
          },
        });
        return req;
      };
      const pending = providerEgressGet(
        'https://files.example/file',
        init,
        resolver,
        transport,
      );
      if (mode === 'end')
        await expect(pending).resolves.toBeInstanceOf(Response);
      else await expect(pending).rejects.toBeInstanceOf(Error);
      expect(jest.getTimerCount()).toBe(0);
      await jest.advanceTimersByTimeAsync(100);
      expect(destroy).toHaveBeenCalledTimes(
        mode === 'oversize' || mode === 'redirect' ? 1 : 0,
      );
    },
  );

  it('expires during DNS and never opens a late socket', async () => {
    let finishDns: (
      value: Awaited<ReturnType<typeof resolver>>,
    ) => void = () => {
      throw new Error('DNS was not started');
    };
    const dns = new Promise<Awaited<ReturnType<typeof resolver>>>((resolve) => {
      finishDns = resolve;
    });
    const transport = jest.fn<
      ReturnType<EgressTransport>,
      Parameters<EgressTransport>
    >();
    const pending = providerEgressGet(
      'https://files.example/file',
      init,
      () => dns,
      transport,
    );
    const rejected = expect(pending).rejects.toBeInstanceOf(
      ProviderEgressTimeoutError,
    );
    await jest.advanceTimersByTimeAsync(50);
    await rejected;
    finishDns(await resolver());
    await jest.advanceTimersByTimeAsync(0);
    expect(transport).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
  });
});
