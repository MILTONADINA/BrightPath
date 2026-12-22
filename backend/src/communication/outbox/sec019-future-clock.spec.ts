import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { COMM_CAPABILITY_GRANTS } from './comm-capability-grants';
import { CommOutboxService } from './comm-outbox.service';
import {
  COMM_SMS_OUTBOX_ADAPTER,
  CommOutboxWorkerService,
} from './comm-outbox-worker.service';
import {
  ACTOR,
  ENQUEUE_INTENT,
  LEARNER_A,
  LEARNER_B,
  SCHOOL,
  TENANT,
  buildFake,
} from './comm-outbox-fake.spec-helper';

// Explicit synthetic deployment settings: none is compiled in (INV-TRUTH-247).
process.env.AFRICASTALKING_SENDER_ID = 'School';

describe('SEC-019 independent future-clock regression', () => {
  it('runs the historical fixtures and the fixed-expiry sweep in isolated realms', () => {
    const result = spawnSync(
      process.execPath,
      [
        '--test',
        '--test-concurrency=1',
        'test/sec019-future-clock.test.cjs',
        'test/sec019-fixed-date-sweep.test.cjs',
      ],
      {
        cwd: resolve(__dirname, '../../..'),
        encoding: 'utf8',
        timeout: 780_000,
        maxBuffer: 32 * 1024 * 1024,
      },
    );
    if (result.status !== 0) {
      process.stdout.write(result.stdout);
      process.stderr.write(result.stderr);
    }
    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('SEC-019 fixed-expiry sweep:');
    expect(result.stdout).toContain('SEC-019 ambient clock: 2040-06-15');
  }, 800_000);
});

describe('SEC-019 real outbox under an independent 2040 clock', () => {
  const future = new Date('2040-06-15T12:00:00.000Z');

  beforeEach(() => {
    // Independent of pinClock; leave the Prisma double's async boundary real.
    jest.useFakeTimers({
      now: future,
      doNotFake: ['setImmediate', 'clearImmediate'],
    });
  });
  afterEach(() => jest.useRealTimers());

  it.each([
    { offset: -1, accepted: 1, suppressed: 1, state: 'suppressed' },
    { offset: 0, accepted: 1, suppressed: 1, state: 'suppressed' },
    { offset: 1, accepted: 2, suppressed: 0, state: 'accepted' },
  ])(
    'rechecks relationship expiry at future now $offset ms, preserving the other recipient',
    async ({ offset, accepted, suppressed, state }) => {
      const fake = buildFake({
        budget: {
          period_start: new Date(future.getTime() - 86_400_000),
          period_end: new Date(future.getTime() + 86_400_000),
        },
      });
      const send = jest.fn(async () => ({
        accepted: true,
        providerReference: 'ref-future-1',
        statusText: 'Success',
      }));
      const module = await Test.createTestingModule({
        providers: [
          CommOutboxService,
          CommOutboxWorkerService,
          { provide: PrismaService, useValue: fake.prisma },
          {
            provide: COMM_CAPABILITY_GRANTS,
            useValue: { isGranted: async () => true },
          },
          {
            provide: COMM_SMS_OUTBOX_ADAPTER,
            useValue: { current: () => ({ provider: 'sandbox', send }) },
          },
        ],
      }).compile();
      try {
        await module.get(CommOutboxService).enqueue(TENANT, ACTOR, {
          intent_id: ENQUEUE_INTENT,
          organization_id: SCHOOL,
          purpose: 'guardian_messaging',
          body: 'Meeting tomorrow',
          learner_refs: [LEARNER_A, LEARNER_B],
        });
        expect(fake.outbox).toHaveLength(2);
        expect(fake.outbox[0].created_at).toEqual(future);
        // Revoke/expire only after durable acceptance, before the provider effect.
        fake.links[0].effective_to = new Date(future.getTime() + offset);
        const worker = module.get(CommOutboxWorkerService);
        await expect(worker.drain()).resolves.toMatchObject({
          claimed: 2,
          accepted,
          suppressed,
          providerConfigured: true,
        });
        expect(fake.outbox[0]).toMatchObject({ state });
        expect(fake.outbox[1]).toMatchObject({ state: 'accepted' });
        expect(send).toHaveBeenCalledTimes(accepted);
        expect(send).toHaveBeenCalledWith(
          expect.objectContaining({ message: 'Meeting tomorrow' }),
        );
        expect(fake.acceptances).toHaveLength(accepted);
        await expect(worker.drain()).resolves.toMatchObject({ claimed: 0 });
        expect(send).toHaveBeenCalledTimes(accepted);
        expect(new Date()).toEqual(future);
      } finally {
        await module.close();
      }
    },
  );
});
