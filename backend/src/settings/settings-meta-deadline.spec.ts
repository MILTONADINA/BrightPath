import { ServiceUnavailableException } from '@nestjs/common';
import { createServer } from 'node:http';
import { setImmediate as nextTurn } from 'node:timers/promises';
import {
  assertMetaOwnership,
  type MetaFetch,
} from './settings-comms-whatsapp-claim.helper';

describe('Meta ownership absolute deadline', () => {
  beforeEach(() =>
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] }),
  );
  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('aborts through real fetch JSON consumption when Meta trickles forever', async () => {
    let interval: NodeJS.Timeout | undefined;
    let chunks = 0;
    let closed = false;
    let signal: AbortSignal | undefined;
    const server = createServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.write('{');
      chunks += 1;
      interval = setInterval(() => {
        res.write(' ');
        chunks += 1;
      }, 250);
      res.on('close', () => {
        closed = true;
        clearInterval(interval);
      });
    });
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('No test port');
    const fetchImpl: MetaFetch = (_url, init) => {
      if ('signal' in init && init.signal instanceof AbortSignal)
        signal = init.signal;
      return fetch(`http://127.0.0.1:${address.port}`, init);
    };
    let error: unknown;
    let settled = false;
    const pending = assertMetaOwnership(
      { phoneNumberId: '123', accessToken: 'test-token' },
      fetchImpl,
    )
      .catch((e: unknown) => {
        error = e;
      })
      .finally(() => {
        settled = true;
      });
    try {
      for (let i = 0; i < 1000 && chunks === 0; i += 1) await nextTurn();
      expect(chunks).toBe(1);
      await jest.advanceTimersByTimeAsync(9999);
      expect(chunks).toBeGreaterThan(2);
      expect(settled).toBe(false);
      await jest.advanceTimersByTimeAsync(1);
      for (let i = 0; i < 100; i += 1) await nextTurn();
      expect(settled).toBe(true);
      await pending;
      expect(error).toBeInstanceOf(ServiceUnavailableException);
      expect(signal?.aborted).toBe(true);
      expect(closed).toBe(true);
    } finally {
      clearInterval(interval);
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('bounds an unresolved fetch and ignores a late successful answer', async () => {
    let complete: (value: Awaited<ReturnType<MetaFetch>>) => void = () => {
      throw new Error('not started');
    };
    const json = jest.fn().mockResolvedValue({ id: '123' });
    const fetchImpl: MetaFetch = () =>
      new Promise((resolve) => {
        complete = resolve;
      });
    let settled = false;
    let error: unknown;
    const pending = assertMetaOwnership(
      { phoneNumberId: '123', accessToken: 'test-token' },
      fetchImpl,
    )
      .catch((e: unknown) => {
        error = e;
      })
      .finally(() => {
        settled = true;
      });
    await jest.advanceTimersByTimeAsync(10000);
    expect(settled).toBe(true);
    await pending;
    expect(error).toBeInstanceOf(ServiceUnavailableException);
    complete({ ok: true, status: 200, json });
    await jest.advanceTimersByTimeAsync(0);
    expect(json).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
  });
});
