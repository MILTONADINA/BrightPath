import { CommOutboxService } from './comm-outbox.service';
import { CommOutboxWorkerService } from './comm-outbox-worker.service';
import type { SmsProviderAdapter } from '../sms/sms-provider-adapter';
import {
  ACTOR,
  ENQUEUE_INTENT,
  GUARDIAN_A,
  LEARNER_A,
  LEARNER_B,
  LINK_A,
  SCHOOL,
  TENANT,
  activeLink,
  buildFake,
  type Fake,
} from './comm-outbox-fake.spec-helper';

/**
 * features/feature-09 FR-019 (mutation and fault injection). Each case injects one fault
 * into the accepted path and asserts the safe outcome; the mutation proof for each guard
 * is its removal making the case fail. Callback replay and false-alert cancel are not
 * covered: no provider callback route and no emergency workflow exist yet.
 */

const grants = { isGranted: async () => true };
const OUTSIDER = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

function service(fake: Fake) {
  return new CommOutboxService(fake.prisma as never, grants);
}

function sandbox(): SmsProviderAdapter & { send: jest.Mock } {
  return {
    provider: 'sandbox',
    send: jest.fn(async () => ({
      accepted: true,
      providerReference: 'ref',
      statusText: 'Success',
    })),
  };
}

function request(overrides: Record<string, unknown> = {}) {
  return {
    intent_id: ENQUEUE_INTENT,
    organization_id: SCHOOL,
    purpose: 'guardian_messaging' as const,
    body: 'Meeting at 9 tomorrow',
    learner_refs: [LEARNER_A, LEARNER_B],
    ...overrides,
  };
}

describe('FR-019 forged audience', () => {
  it('ignores a caller-supplied recipient list, phone or relationship id: only relationships decide', async () => {
    const fake = buildFake({
      links: [activeLink(LINK_A, LEARNER_A, GUARDIAN_A)],
    });
    const forged = request({
      recipients: ['+255700009999'],
      phone: '+255700009999',
      recipient_relationship_id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
      person_ref: OUTSIDER,
    });

    const result = await service(fake).enqueue(TENANT, ACTOR, forged as never);

    expect(result.queued).toBe(1);
    expect(fake.outbox.map((row) => row.recipient_relationship_id)).toEqual([
      LINK_A,
    ]);
    expect(JSON.stringify(fake.outbox)).not.toContain('+255700009999');
  });

  it('refuses a learner of another school or tenant outright rather than sending to the rest', async () => {
    const fake = buildFake();
    await expect(
      service(fake).enqueue(
        TENANT,
        ACTOR,
        request({ learner_refs: [LEARNER_A, OUTSIDER] }) as never,
      ),
    ).rejects.toThrow('COMM_OUTBOX_LEARNER_UNAVAILABLE');
    expect(fake.outbox).toHaveLength(0);
  });

  it('does not let a relationship of another learner stand in for a named one', async () => {
    const fake = buildFake({
      links: [activeLink(LINK_A, OUTSIDER, GUARDIAN_A)],
    });
    await expect(
      service(fake).enqueue(TENANT, ACTOR, request() as never),
    ).rejects.toThrow('COMM_OUTBOX_NO_RECIPIENTS');
  });
});

describe('FR-019 partial cohort', () => {
  it('queues only the learners that have a relationship and never invents one for the rest', async () => {
    const fake = buildFake({
      links: [activeLink(LINK_A, LEARNER_A, GUARDIAN_A)],
    });

    const result = await service(fake).enqueue(
      TENANT,
      ACTOR,
      request() as never,
    );

    expect(result.queued).toBe(1);
    expect(fake.outbox).toHaveLength(1);
  });

  it('delivers to the cohort members still current at dispatch when some change midway', async () => {
    const fake = buildFake();
    await service(fake).enqueue(TENANT, ACTOR, request() as never);
    fake.links[0].state = 'revoked';
    const adapter = sandbox();
    const worker = new CommOutboxWorkerService(fake.prisma as never, {
      current: () => adapter,
    });

    const result = await worker.drain();

    expect(result).toMatchObject({ claimed: 2, accepted: 1, suppressed: 1 });
    expect(adapter.send).toHaveBeenCalledTimes(1);
  });

  it('counts a worker crash after the effect marker as indeterminate for that row only', async () => {
    const fake = buildFake();
    await service(fake).enqueue(TENANT, ACTOR, request() as never);
    const adapter = sandbox();
    adapter.send.mockRejectedValueOnce(new Error('process died'));
    const worker = new CommOutboxWorkerService(fake.prisma as never, {
      current: () => adapter,
    });

    const result = await worker.drain();

    expect(result).toMatchObject({ indeterminate: 1, accepted: 1 });
    expect(
      fake.outbox.filter((row) => row.state === 'indeterminate'),
    ).toHaveLength(1);
  });
});

describe('FR-019 stale and forged state on an accepted batch', () => {
  it('refuses a replayed intent whose body or audience was altered', async () => {
    const fake = buildFake();
    await service(fake).enqueue(TENANT, ACTOR, request() as never);

    await expect(
      service(fake).enqueue(
        TENANT,
        ACTOR,
        request({ learner_refs: [LEARNER_A] }) as never,
      ),
    ).rejects.toThrow('COMM_OUTBOX_INTENT_REUSED');
    expect(fake.outbox).toHaveLength(2);
  });

  it('does not dispatch a row twice when two workers drain the same backlog', async () => {
    const fake = buildFake();
    await service(fake).enqueue(TENANT, ACTOR, request() as never);
    const adapter = sandbox();
    const worker = () =>
      new CommOutboxWorkerService(fake.prisma as never, {
        current: () => adapter,
      });

    await worker().drain();
    await worker().drain();

    expect(adapter.send).toHaveBeenCalledTimes(2);
  });
});
