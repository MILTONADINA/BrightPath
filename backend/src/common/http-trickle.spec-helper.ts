import axios, { type AxiosRequestConfig } from 'axios';
import { createServer } from 'node:http';
import { setImmediate as nextTurn } from 'node:timers/promises';

/** Real installed Axios HTTP adapter; only its destination is replaced locally. */
export async function localAxiosTrickle() {
  const original = axios.defaults.adapter;
  const adapter = axios.getAdapter('http');
  const signals: AxiosRequestConfig['signal'][] = [];
  const requests: AxiosRequestConfig[] = [];
  let chunks = 0;
  let closed = 0;
  const intervals: NodeJS.Timeout[] = [];
  const server = createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.write(' ');
    chunks += 1;
    const interval = setInterval(() => {
      res.write(' ');
      chunks += 1;
    }, 250);
    intervals.push(interval);
    res.on('close', () => {
      closed += 1;
      clearInterval(interval);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No local port');
  axios.defaults.adapter = (config) => {
    signals.push(config.signal);
    requests.push(config);
    return adapter({
      ...config,
      url: `http://127.0.0.1:${address.port}/trickle`,
      proxy: false,
      maxRedirects: 0,
    });
  };
  return {
    signals,
    requests,
    get chunks() {
      return chunks;
    },
    get closed() {
      return closed;
    },
    async ready() {
      for (let i = 0; i < 1000 && chunks === 0; i += 1) await nextTurn();
      expect(chunks).toBeGreaterThan(0);
    },
    async flush() {
      for (let i = 0; i < 20; i += 1) await nextTurn();
    },
    async cleanup() {
      axios.defaults.adapter = original;
      intervals.forEach(clearInterval);
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    },
  };
}

export async function expectTrickleDeadline<T>(
  wire: Awaited<ReturnType<typeof localAxiosTrickle>>,
  budget: number,
  operation: Promise<T>,
): Promise<{ value?: T; error?: unknown }> {
  let settled = false;
  const outcome: { value?: T; error?: unknown } = {};
  const observed = operation.then(
    (value) => {
      settled = true;
      outcome.value = value;
    },
    (error: unknown) => {
      settled = true;
      outcome.error = error;
    },
  );
  await wire.ready();
  await jest.advanceTimersByTimeAsync(budget - 1);
  expect(wire.chunks).toBeGreaterThan(2);
  expect(settled).toBe(false);
  await jest.advanceTimersByTimeAsync(1);
  await wire.flush();
  expect(settled).toBe(true);
  await observed;
  expect(wire.signals.at(-1)?.aborted).toBe(true);
  expect(wire.closed).toBe(1);
  expect(jest.getTimerCount()).toBe(0);
  return outcome;
}
