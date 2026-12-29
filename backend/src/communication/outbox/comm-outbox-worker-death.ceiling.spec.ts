/**
 * INV-TRUTH-006: the worker-death harness keeps one waiter per pending next()
 * call, under a ceiling that fails instead of dropping one. No process is
 * forked and no database is used here.
 */
import { EventEmitter } from 'node:events';
import { fork } from 'node:child_process';
import {
  DEATH_MAX_WAITERS,
  startWorker,
} from './comm-outbox-worker-death.spec-helper';

jest.mock('node:child_process', () => ({ fork: jest.fn() }));

function fakeChild() {
  const child = Object.assign(new EventEmitter(), {
    pid: 1,
    exitCode: null,
    signalCode: null,
    send: jest.fn(),
    kill: jest.fn(),
  });
  jest.mocked(fork).mockReturnValue(child as never);
  const worker = startWorker({
    url: 'unused',
    mode: 'claim-and-exit',
    now: '2026-01-01T00:00:00.000Z',
    limit: 1,
  });
  return { child, worker };
}

describe('worker-death harness waiter ceiling (INV-TRUTH-006)', () => {
  it('wakes every waiter up to the ceiling', async () => {
    const { child, worker } = fakeChild();
    const pending = Array.from({ length: DEATH_MAX_WAITERS }, () =>
      worker.next('ready'),
    );
    child.emit('message', { kind: 'ready' });
    await expect(Promise.all(pending)).resolves.toHaveLength(DEATH_MAX_WAITERS);
    child.emit('exit', 0, null);
  });

  it('rejects the waiter past the ceiling', async () => {
    const { child, worker } = fakeChild();
    const pending = Array.from({ length: DEATH_MAX_WAITERS }, () =>
      worker.next('ready'),
    );
    const extra = worker.next('ready');
    // Settles the extra call either way, so a missing ceiling fails, not hangs.
    setImmediate(() => child.emit('message', { kind: 'ready' }));
    await expect(extra).rejects.toThrow('waiter ceiling');
    await Promise.all(pending);
    child.emit('exit', 0, null);
  });
});
