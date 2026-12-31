import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { join } from 'node:path';
import type { Prisma } from '@prisma/client';
import type { QueryResultRow } from 'pg';
import type { SignupDatabase, SignupSql } from './signup-safeguards.ports';

interface Reply {
  id: number;
  result?: unknown;
  error?: string;
}
export class SignupTestDatabase implements SignupDatabase, SignupSql {
  private readonly child = spawn(
    process.execPath,
    [join(__dirname, 'signup-pglite.spec-helper.mjs')],
    { stdio: ['pipe', 'pipe', 'inherit'] },
  );
  private next = 0;
  private tail: Promise<void> = Promise.resolve();
  private readonly pending = new Map<
    number,
    {
      resolve(value: unknown): void;
      reject(error: Error): void;
    }
  >();

  constructor() {
    createInterface({ input: this.child.stdout }).on('line', (line: string) => {
      const reply = JSON.parse(line, (name: string, value: unknown) =>
        typeof value === 'string' && (name.endsWith('_at') || name === 'now')
          ? new Date(value)
          : value,
      ) as Reply;
      const waiting = this.pending.get(reply.id);
      this.pending.delete(reply.id);
      if (reply.error) waiting?.reject(new Error(reply.error));
      else waiting?.resolve(reply.result);
    });
    this.child.on('exit', () => {
      for (const waiting of this.pending.values())
        waiting.reject(new Error('SQL_CHILD_EXITED'));
      this.pending.clear();
    });
  }
  private request(
    kind: string,
    text = '',
    values: unknown[] = [],
    paramTypes: number[] = [],
  ): Promise<unknown> {
    const id = ++this.next;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.child.stdin.write(
        JSON.stringify({ id, kind, text, values, paramTypes }) + '\n',
      );
    });
  }
  /** A tagged statement is bound as Prisma binds it: a string is `text` and a
   * date `timestamptz`, so a missing uuid or jsonb cast fails here too. A test's
   * own SQL text keeps the server's type inference. */
  async query<R extends QueryResultRow>(
    statement: string | Prisma.Sql,
    values: unknown[] = [],
  ) {
    const tagged = typeof statement !== 'string';
    const bound = tagged ? statement.values : values;
    return (await this.request(
      'query',
      tagged ? statement.text : statement,
      bound,
      tagged
        ? bound.map((value) =>
            typeof value === 'string' ? 25 : value instanceof Date ? 1184 : 0,
          )
        : [],
    )) as { rows: R[] };
  }
  async exec(text: string): Promise<void> {
    await this.request('exec', text);
  }
  async close(): Promise<void> {
    await this.request('close');
    this.child.stdin.end();
  }
  transaction<T>(work: (sql: SignupSql) => Promise<T>): Promise<T> {
    const result = this.tail.then(async () => {
      await this.query('BEGIN');
      try {
        const value = await work(this);
        await this.query('COMMIT');
        return value;
      } catch (error) {
        await this.query('ROLLBACK');
        throw error;
      }
    });
    this.tail = result.then(
      () => {},
      () => {},
    );
    return result;
  }
}
