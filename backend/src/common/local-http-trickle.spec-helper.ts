import { createServer } from 'node:http';
import { setImmediate as nextTurn } from 'node:timers/promises';

/** Loopback-only wire: headers arrive, but the response body never ends. */
export async function localHttpTrickle(status = 200, intervalMs = 250) {
  let chunks = 0;
  let closed = 0;
  const intervals: NodeJS.Timeout[] = [];
  const server = createServer((_req, res) => {
    res.writeHead(status, {
      'Content-Type': 'application/json',
      Location: 'http://169.254.169.254/refused',
    });
    res.write(' ');
    chunks += 1;
    const interval = setInterval(() => {
      res.write(' ');
      chunks += 1;
    }, intervalMs);
    intervals.push(interval);
    res.on('close', () => {
      closed += 1;
      clearInterval(interval);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No local port');
  return {
    url: `http://127.0.0.1:${address.port}/trickle`,
    port: address.port,
    get chunks() {
      return chunks;
    },
    get closed() {
      return closed;
    },
    async flushUntil(predicate: () => boolean) {
      for (let i = 0; i < 1000 && !predicate(); i += 1) await nextTurn();
      expect(predicate()).toBe(true);
    },
    async cleanup() {
      intervals.forEach(clearInterval);
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    },
  };
}
