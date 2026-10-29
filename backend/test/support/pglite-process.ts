import { spawn, type ChildProcessByStdio } from 'node:child_process';
import type { Readable, Writable } from 'node:stream';
import { createInterface } from 'node:readline';
import { join } from 'node:path';

type Reply = { id: number; rows?: Record<string, unknown>[]; error?: string };

/** A real PostgreSQL (pglite) in a child process; see pglite-sql-worker.mjs. */
export class PgliteProcess {
  private readonly child: ChildProcessByStdio<Writable, Readable, null>;
  private readonly pending = new Map<number, (reply: Reply) => void>();
  private next = 0;

  constructor() {
    this.child = spawn(
      process.execPath,
      [join(__dirname, 'pglite-sql-worker.mjs')],
      { stdio: ['pipe', 'pipe', 'inherit'] },
    );
    createInterface({ input: this.child.stdout }).on('line', (line) => {
      const reply = JSON.parse(line) as Reply;
      this.pending.get(reply.id)?.(reply);
      this.pending.delete(reply.id);
    });
  }

  private call(op: 'exec' | 'query', text: string, values?: unknown[]) {
    const id = this.next++;
    return new Promise<Record<string, unknown>[]>((resolve, reject) => {
      this.pending.set(id, (reply) =>
        reply.error === undefined
          ? resolve(reply.rows ?? [])
          : reject(new Error(reply.error)),
      );
      this.child.stdin.write(`${JSON.stringify({ id, op, text, values })}\n`);
    });
  }

  exec(text: string): Promise<unknown> {
    return this.call('exec', text);
  }

  async query(text: string, values: unknown[] = []) {
    return { rows: await this.call('query', text, values) };
  }

  close(): Promise<void> {
    this.child.stdin.end();
    return new Promise((resolve) => this.child.once('close', () => resolve()));
  }
}
