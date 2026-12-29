/**
 * features/feature-09 FR-023 (BP-COMMS-PROVIDER-CHANNEL-001). A separate OS
 * process that runs the production outbox claim and effect-marker transitions
 * against the runner-owned PostgreSQL database, so a test can SIGKILL a real
 * worker mid-dispatch. Nothing here reimplements a transition: the child calls
 * claimOutboxRows and markDispatching from comm-outbox-transition.helper.ts.
 */
import { fork } from 'node:child_process';
import { Pool } from 'pg';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  claimOutboxRows,
  markDispatching,
} from './comm-outbox-transition.helper';
import type { ClaimedOutboxRow } from './comm-outbox-recheck.helper';

export type WorkerMode =
  | 'claim-and-hang'
  | 'mark-and-hang'
  | 'claim-and-exit'
  /** Claims `limit` rows at a time until the queue is empty, then exits. */
  | 'drain-and-exit';

export interface WorkerInput {
  url: string;
  mode: WorkerMode;
  /** ISO time the worker uses as its clock. */
  now: string;
  limit: number;
}

export type WorkerReport =
  | { kind: 'ready' }
  | { kind: 'claimed'; rows: ClaimedOutboxRow[] }
  | { kind: 'marked'; row: ClaimedOutboxRow; generation: number | null }
  | { kind: 'error'; message: string };

export const DEATH_PROVIDER = 'fake-sms-proof';
export const DEATH_ACCOUNT = 'proof-account-1';
/** INV-TRUTH-006: hard ceiling of next() calls pending on one worker. */
export const DEATH_MAX_WAITERS = 100;

export interface OwnedWorker {
  pid: number | undefined;
  /** Resolves with the first report of the given kind. */
  next(kind: WorkerReport['kind']): Promise<WorkerReport>;
  go(): void;
  kill(): void;
  exit: Promise<{ code: number | null; signal: NodeJS.Signals | null }>;
}

/** Forks one worker process; it connects, reports ready and waits for go(). */
export function startWorker(input: WorkerInput): OwnedWorker {
  const child = fork(__filename, [], {
    execArgv: ['-r', require.resolve('ts-node/register/transpile-only')],
    env: {
      PATH: process.env.PATH,
      NODE_PATH: process.env.NODE_PATH,
      TS_NODE_PROJECT: require.resolve('../../../tsconfig.json'),
    },
    stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
  });
  let stderr = '';
  child.stderr?.on('data', (chunk: Buffer) => (stderr += chunk.toString()));
  const reports: WorkerReport[] = [];
  const waiters: Array<() => void> = [];
  child.on('message', (message: WorkerReport) => {
    reports.push(message);
    waiters.splice(0).forEach((wake) => wake());
  });
  const timer = setTimeout(() => child.kill('SIGKILL'), 30000);
  const exit = new Promise<{
    code: number | null;
    signal: NodeJS.Signals | null;
  }>((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      clearTimeout(timer);
      waiters.splice(0).forEach((wake) => wake());
      resolve({ code, signal });
    });
  });
  child.send(input);
  return {
    pid: child.pid,
    next: async (kind) => {
      for (;;) {
        const error = reports.find((report) => report.kind === 'error');
        if (error) throw new Error(`worker failed: ${JSON.stringify(error)}`);
        const found = reports.find((report) => report.kind === kind);
        if (found) return found;
        if (child.exitCode !== null || child.signalCode !== null)
          throw new Error(`worker exited before ${kind}: ${stderr}`);
        if (waiters.length >= DEATH_MAX_WAITERS)
          throw new Error(`worker waiter ceiling reached before ${kind}`);
        await new Promise<void>((wake) => waiters.push(wake));
      }
    },
    go: () => child.send('go'),
    kill: () => {
      if (!child.kill('SIGKILL')) throw new Error('worker did not stop');
    },
    exit,
  };
}

if (require.main === module) {
  process.once('message', (input: WorkerInput) => {
    void (async () => {
      const pool = new Pool({
        connectionString: input.url,
        options: '-c role=service_role',
        max: 1,
      });
      const db = new PrismaClient({ adapter: new PrismaPg(pool) });
      try {
        await db.$queryRaw`SELECT 1`;
        const go = new Promise<void>((resolve) =>
          process.on('message', (m) => m === 'go' && resolve()),
        );
        process.send?.({ kind: 'ready' } satisfies WorkerReport);
        await go;
        const now = new Date(input.now);
        const rows = await claimOutboxRows(db, input.limit, now);
        if (input.mode === 'drain-and-exit') {
          for (let batch = rows; batch.length > 0;) {
            batch = await claimOutboxRows(db, input.limit, now);
            rows.push(...batch);
          }
        }
        process.send?.({ kind: 'claimed', rows } satisfies WorkerReport);
        if (
          input.mode === 'claim-and-exit' ||
          input.mode === 'drain-and-exit'
        ) {
          await db.$disconnect();
          process.exit(0);
        }
        if (input.mode === 'mark-and-hang' && rows[0]) {
          const generation = await markDispatching(db, rows[0], now, {
            provider: DEATH_PROVIDER,
            accountRef: DEATH_ACCOUNT,
          });
          process.send?.({
            kind: 'marked',
            row: rows[0],
            generation,
          } satisfies WorkerReport);
        }
        // The provider call is "in flight": the process stays alive until killed.
        setInterval(() => undefined, 1000);
      } catch (error) {
        process.send?.({
          kind: 'error',
          message: error instanceof Error ? error.message : String(error),
        } satisfies WorkerReport);
        process.exit(1);
      }
    })();
  });
}
