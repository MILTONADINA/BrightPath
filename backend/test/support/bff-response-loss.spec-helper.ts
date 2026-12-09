import { createServer, createConnection, type Socket } from 'node:net';

/** Test-only PostgreSQL wire fault. No SQL implementation or fabricated result. */
export class BffResponseLossProxy {
  private readonly sockets = new Set<Socket>();
  private readonly server = createServer((downstream) => {
    const upstream = createConnection({ host: '127.0.0.1', port: this.port });
    this.sockets.add(downstream);
    this.sockets.add(upstream);
    let clientBytes = Buffer.alloc(0);
    let response = Buffer.alloc(0);
    let selected = false;
    const close = () => {
      downstream.destroy();
      upstream.destroy();
      this.sockets.delete(downstream);
      this.sockets.delete(upstream);
    };
    downstream.on('error', close);
    upstream.on('error', close);
    downstream.on('close', close);
    upstream.on('close', close);
    downstream.on('data', (chunk: Buffer) => {
      clientBytes = Buffer.concat([clientBytes, chunk]).subarray(-65536);
      if (this.fault && clientBytes.includes(Buffer.from(this.fault.routine))) {
        selected = true;
        clientBytes = Buffer.alloc(0);
      }
      upstream.write(chunk);
    });
    upstream.on('data', (chunk: Buffer) => {
      if (!selected || !this.fault) {
        downstream.write(chunk);
        return;
      }
      response = Buffer.concat([response, chunk]);
      while (response.length >= 5) {
        const size = response.readInt32BE(1) + 1;
        if (size < 5 || size > 4 * 1024 * 1024) {
          this.rejectLoss(new Error('Invalid PostgreSQL response frame'));
          close();
          return;
        }
        if (response.length < size) return;
        const frame = response.subarray(0, size);
        response = response.subarray(size);
        if (frame[0] !== 90) continue; // ReadyForQuery, after implicit commit.
        const fault = this.fault;
        this.fault = undefined; // Reconnect/cleanup is never faulted again.
        clearTimeout(this.deadline);
        if (frame.length !== 6 || frame[5] !== 73) {
          this.rejectLoss(
            new Error('Loss requires an idle committed transaction'),
          );
          close();
          return;
        }
        void fault.witness().then(
          () => {
            this.resolveLoss();
            close(); // None of this statement's response reaches the driver.
          },
          (error: unknown) => {
            this.rejectLoss(error);
            close();
          },
        );
        return;
      }
    });
  });
  private fault?: { routine: string; witness: () => Promise<void> };
  private resolveLoss!: () => void;
  private rejectLoss!: (error: unknown) => void;
  readonly loss = new Promise<void>((resolve, reject) => {
    this.resolveLoss = resolve;
    this.rejectLoss = reject;
  });
  private deadline?: NodeJS.Timeout;

  constructor(private readonly port: number) {}

  async listen(base: URL): Promise<URL> {
    await new Promise<void>((resolve, reject) => {
      this.server.once('error', reject);
      this.server.listen(0, '127.0.0.1', resolve);
    });
    const address = this.server.address();
    if (!address || typeof address === 'string')
      throw new Error('No proxy port');
    const url = new URL(base);
    url.port = String(address.port);
    return url;
  }

  arm(routine: string, witness: () => Promise<void>): void {
    if (!/^bff_[a-z_]+$/.test(routine) || this.fault)
      throw new Error('Invalid or duplicate loss arm');
    this.fault = { routine, witness };
    this.deadline = setTimeout(() => {
      this.rejectLoss(
        new Error('No witnessed committed PostgreSQL response loss'),
      );
      for (const socket of this.sockets) socket.destroy();
    }, 10000);
    this.deadline.unref();
    // Work and witness settle asynchronously; preserve the rejection for the
    // awaited loss assertion without an intermediate unhandled rejection.
    void this.loss.catch(() => undefined);
  }

  async close(): Promise<void> {
    clearTimeout(this.deadline);
    for (const socket of this.sockets) socket.destroy();
    await new Promise<void>((resolve, reject) => {
      this.server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}
