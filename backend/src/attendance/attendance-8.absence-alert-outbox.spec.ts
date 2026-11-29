import {
  ACTOR,
  LEARNER_A,
  LINK_A,
  SCHOOL,
  TENANT,
  buildFake,
  type FakeOptions,
} from '../communication/outbox/comm-outbox-fake.spec-helper';
import { enqueueAbsenceAlerts } from './attendance-absence-alert.helper';

/**
 * attendance-8: a guardian absence alert is durable. It is written to the
 * communication outbox in the transaction of the mark, idempotent on the mark's
 * identity, and passes the outbox's own gates (relationship, budget; the
 * preference and quiet-hours gates run at dispatch from the same rows).
 */
const RECORD = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const DATE = new Date('2026-04-01T00:00:00.000Z');
const GUARDIAN_USER = '88888888-8888-4888-8888-888888888888';

function world(options: FakeOptions = {}) {
  const fake = buildFake(options);
  const guardianLinks = [
    {
      student_id: LEARNER_A,
      guardians: { user_id: GUARDIAN_USER },
      students: { first_name: 'Ada', last_name: 'Lovelace' },
    },
  ];
  fake.prisma.student_guardians = {
    findMany: jest.fn(() => Promise.resolve(guardianLinks)),
  };
  const run = () =>
    (
      fake.prisma.$transaction as (
        fn: (tx: never) => Promise<unknown>,
      ) => Promise<unknown>
    )((tx) =>
      enqueueAbsenceAlerts(tx, {
        tenantId: TENANT,
        organizationId: SCHOOL,
        actorId: ACTOR,
        recordId: RECORD,
        date: DATE,
        studentIds: [LEARNER_A],
      }),
    );
  return { fake, run };
}

describe('attendance-8: the absence alert is written to the outbox, not sent in flight', () => {
  it('queues one outbox row for the learner’s guardian relationship, with its audit fact', async () => {
    const { fake, run } = world();
    await run();
    expect(fake.outbox).toHaveLength(1);
    expect(fake.outbox[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      channel: 'sms',
      purpose: 'guardian_messaging',
      recipient_relationship_id: LINK_A,
      state: 'queued',
      enqueued_by: ACTOR,
    });
    expect(String(fake.outbox[0].body)).toContain('2026-04-01');
    expect(fake.audit).toHaveLength(1);
  });

  it('is idempotent on the mark identity: a replay of the same mark adds no row', async () => {
    const { fake, run } = world();
    await run();
    await run();
    expect(fake.outbox).toHaveLength(1);
  });

  it('a learner with no live relationship yields no row and does not fail the mark', async () => {
    const { fake, run } = world({ links: [] });
    await expect(run()).resolves.toBeUndefined();
    expect(fake.outbox).toHaveLength(0);
  });

  it('with no SMS budget configured the alert is not queued and the mark is not failed', async () => {
    const { fake, run } = world({ budget: null });
    await expect(run()).resolves.toBeUndefined();
    expect(fake.outbox).toHaveLength(0);
  });

  it('a guardian link with no linked account yields no row', async () => {
    const { fake, run } = world();
    fake.prisma.student_guardians = {
      findMany: jest.fn(() =>
        Promise.resolve([
          {
            student_id: LEARNER_A,
            guardians: { user_id: null },
            students: { first_name: 'Ada' },
          },
        ]),
      ),
    };
    await run();
    expect(fake.outbox).toHaveLength(0);
  });
});
