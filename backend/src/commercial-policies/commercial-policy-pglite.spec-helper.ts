import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

/** One in-memory PostgreSQL in a child process (Jest cannot load it). */
export function pgliteSql() {
  const child = spawn(process.execPath, [
    join(__dirname, '../signup-safeguards/signup-pglite.spec-helper.mjs'),
  ]);
  const waiting = new Map<number, (value: Record<string, unknown>) => void>();
  createInterface({ input: child.stdout }).on('line', (line) => {
    const answer = JSON.parse(line) as Record<string, unknown>;
    waiting.get(answer.id as number)?.(answer);
  });
  let next = 0;
  const send = async (kind: string, text?: string, values?: unknown[]) => {
    const id = ++next;
    const answer = await new Promise<Record<string, unknown>>((resolve) => {
      waiting.set(id, resolve);
      child.stdin.write(JSON.stringify({ id, kind, text, values }) + '\n');
    });
    if (answer.error) throw new Error(answer.error as string);
    return (answer.result as { rows?: unknown[] } | null)?.rows ?? [];
  };
  return {
    exec: (text: string) => send('exec', text),
    query: (text: string, values: unknown[]) => send('query', text, values),
    transaction: async <T>(work: () => Promise<T>) => {
      await send('exec', 'BEGIN');
      try {
        const result = await work();
        await send('exec', 'COMMIT');
        return result;
      } catch (error) {
        await send('exec', 'ROLLBACK');
        throw error;
      }
    },
    close: async () => {
      await send('close');
      child.stdin.end();
    },
  };
}
