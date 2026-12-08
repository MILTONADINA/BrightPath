import { fork } from 'node:child_process';
import { Pool } from 'pg';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { UnauthorizedException } from '@nestjs/common';
import { BffSessionCrypto } from '../../src/auth/bff-session-crypto.helper';
import { BffSessionStore } from '../../src/auth/bff-session.store';

interface RestartProbe {
  url: string;
  handle: string;
  handleKey: string;
  encryptionKey: string;
}

interface CreationProbe extends Omit<RestartProbe, 'handle'> {
  mode: 'create';
  attempt: string;
  userId: string;
  tenantId: string;
}

export function startCreationProcess(input: CreationProbe) {
  const child = fork(__filename, [], {
    execArgv: ['-r', require.resolve('ts-node/register/transpile-only')],
    env: {
      PATH: process.env.PATH,
      NODE_PATH: process.env.NODE_PATH,
      TS_NODE_PROJECT: require.resolve('../../tsconfig.json'),
    },
    stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
  });
  const messages: unknown[] = [];
  child.on('message', (message: unknown) => messages.push(message));
  const timer = setTimeout(() => child.kill('SIGKILL'), 20000);
  const result = new Promise<{
    code: number | null;
    signal: NodeJS.Signals | null;
    messages: unknown[];
  }>((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      clearTimeout(timer);
      resolve({ code, signal, messages });
    });
  });
  child.send(input);
  return {
    pid: child.pid,
    crash: () => {
      if (!child.kill('SIGKILL')) throw new Error('Owned writer did not stop');
    },
    result,
  };
}

/** A new OS process, not a reconstructed object sharing a pool or module state. */
export async function probeAfterProcessRestart(
  input: RestartProbe,
): Promise<void> {
  const child = fork(__filename, [], {
    execArgv: ['-r', require.resolve('ts-node/register/transpile-only')],
    env: {
      PATH: process.env.PATH,
      NODE_PATH: process.env.NODE_PATH,
      TS_NODE_PROJECT: require.resolve('../../tsconfig.json'),
    },
    stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
  });
  const messages: unknown[] = [];
  let stderr = '';
  child.on('message', (message: unknown) => messages.push(message));
  child.stderr?.on('data', (chunk: Buffer) => (stderr += chunk.toString()));
  const timer = setTimeout(() => child.kill('SIGKILL'), 20000);
  const exit = new Promise<void>((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code) => {
      clearTimeout(timer);
      if (
        code === 0 &&
        JSON.stringify(messages) === '["terminal-handle-refused"]'
      )
        resolve();
      else reject(new Error(`Restart probe failed (exit ${code}): ${stderr}`));
    });
  });
  child.send(input);
  await exit;
}

if (require.main === module) {
  process.once('message', (input: RestartProbe | CreationProbe) => {
    void (async () => {
      const pool = new Pool({
        connectionString: input.url,
        options: '-c role=service_role',
        max: 1,
      });
      const db = new PrismaClient({ adapter: new PrismaPg(pool) });
      const crypto = new BffSessionCrypto('test1', [
        {
          id: 'test1',
          handleKey: Buffer.from(input.handleKey, 'hex'),
          encryptionKey: Buffer.from(input.encryptionKey, 'hex'),
        },
      ]);
      const store = new BffSessionStore(db, crypto);
      try {
        if ('mode' in input) {
          try {
            await store.create(
              input.attempt,
              {
                userId: input.userId,
                tenantId: input.tenantId,
                scope: 'tenant',
              },
              {
                accessToken: 'crash-access-canary',
                refreshToken: 'crash-refresh-canary',
              },
              new Date(Date.now() + 600000),
              new Date(Date.now() + 1200000),
            );
            process.send?.('created');
          } catch (error) {
            if (!(error instanceof UnauthorizedException)) throw error;
            process.send?.('attempt-refused');
          }
          return;
        }
        for (const read of [
          () => store.load(input.handle),
          () => store.claimRefresh(input.handle, new Date(Date.now() + 1000)),
        ]) {
          try {
            await read();
            throw new Error(
              'A terminal handle regained authority after restart',
            );
          } catch (error) {
            if (!(error instanceof UnauthorizedException)) throw error;
          }
        }
        process.send?.('terminal-handle-refused');
      } finally {
        await db.$disconnect();
        await pool.end();
        process.disconnect?.();
      }
    })().catch(() => {
      process.exitCode = 1;
    });
  });
}
