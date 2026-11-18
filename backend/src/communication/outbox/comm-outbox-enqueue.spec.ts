import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { CommOutboxService } from './comm-outbox.service';
import { CommOutboxController } from './comm-outbox.controller';
import {
  COMM_CAPABILITY_NOT_GRANTED,
  DenyAllCommCapabilityGrants,
  type CommCapabilityGrantSource,
} from './comm-capability-grants';
import type { CommOutboxEnqueueDto } from '../dto/comm-outbox.dto';
import {
  ACTOR,
  ENQUEUE_INTENT,
  LEARNER_A,
  LEARNER_B,
  LINK_A,
  OTHER_INTENT,
  SCHOOL,
  TENANT,
  activeLink,
  buildFake,
  type Fake,
  type FakeOptions,
} from './comm-outbox-fake.spec-helper';

/**
 * features/feature-09 FR-023 (BP-COMMS-PROVIDER-CHANNEL-001), FR-015
 * (BP-COMMS-RECIPIENT-LINK-AC-001), FR-017 (BP-COMMS-SMS-BUDGET-001), FR-024
 * (BP-COMMS-CAPABILITY-001). Acceptance, audit and segment reservation commit in one
 * transaction before any provider effect; the audience comes only from relationships.
 */

const BODY = 'Meeting at 9 tomorrow';
const GRANTED: CommCapabilityGrantSource = { isGranted: async () => true };

function dto(
  overrides: Partial<CommOutboxEnqueueDto> = {},
): CommOutboxEnqueueDto {
  return {
    intent_id: ENQUEUE_INTENT,
    organization_id: SCHOOL,
    purpose: 'guardian_messaging',
    body: BODY,
    learner_refs: [LEARNER_A, LEARNER_B],
    ...overrides,
  };
}

function service(fake: Fake, grants: CommCapabilityGrantSource = GRANTED) {
  return new CommOutboxService(fake.prisma as never, grants);
}

function fakeWith(options: FakeOptions = {}): Fake {
  return buildFake(options);
}

describe('FR-023 outbox acceptance commits durably before dispatch', () => {
  it('queues one row per relationship-resolved recipient carrying relationship id and purpose, with its audit row', async () => {
    const fake = fakeWith();
    const result = await service(fake).enqueue(TENANT, ACTOR, dto());

    expect(result.queued).toBe(2);
    expect(result.replayed).toBe(false);
    expect(result.reserved_segments).toBe(2);
    expect(fake.outbox).toHaveLength(2);
    expect(
      fake.outbox.map((row) => row.recipient_relationship_id).sort(),
    ).toEqual([LINK_A, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'].sort());
    for (const row of fake.outbox) {
      expect(row).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        purpose: 'guardian_messaging',
        state: 'queued',
        reserved_segments: 1,
        budget_version: 1,
        batch_intent_id: ENQUEUE_INTENT,
        enqueued_by: ACTOR,
      });
    }
    expect(fake.audit).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        user_id: ACTOR,
        resource_type: 'comm_outbox_batch',
        resource_id: ENQUEUE_INTENT,
        status: 'success',
      }),
    ]);
    expect(JSON.stringify(result)).not.toContain(BODY);
  });

  it('replays the same batch for a reused intent and refuses a different body under it', async () => {
    const fake = fakeWith();
    const first = await service(fake).enqueue(TENANT, ACTOR, dto());
    const replay = await service(fake).enqueue(TENANT, ACTOR, dto());

    expect(replay.replayed).toBe(true);
    expect(replay.items.map((i) => i.id)).toEqual(first.items.map((i) => i.id));
    expect(fake.outbox).toHaveLength(2);
    await expect(
      service(fake).enqueue(TENANT, ACTOR, dto({ body: 'A different notice' })),
    ).rejects.toThrow(new ConflictException('COMM_OUTBOX_INTENT_REUSED'));
    expect(fake.outbox).toHaveLength(2);
  });

  it('refuses a learner outside the named school before reserving anything', async () => {
    const fake = fakeWith({
      students: [
        {
          id: LEARNER_A,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          deleted_at: null,
        },
        {
          id: LEARNER_B,
          tenant_id: TENANT,
          organization_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
          deleted_at: null,
        },
      ],
    });
    await expect(service(fake).enqueue(TENANT, ACTOR, dto())).rejects.toThrow(
      new ForbiddenException('COMM_OUTBOX_LEARNER_UNAVAILABLE'),
    );
    expect(fake.outbox).toHaveLength(0);
    expect(fake.audit).toHaveLength(0);
  });

  it('refuses a body with sensitive detail and an empty sanitized body', async () => {
    const fake = fakeWith();
    await expect(
      service(fake).enqueue(
        TENANT,
        ACTOR,
        dto({ body: 'Your fee balance is overdue' }),
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'SMS_PREVIEW_SENSITIVE_DETAIL',
        categories: ['debt'],
      }),
    });
    await expect(
      service(fake).enqueue(TENANT, ACTOR, dto({ body: '<script></script>' })),
    ).rejects.toThrow(new BadRequestException('COMM_OUTBOX_BODY_EMPTY'));
    expect(fake.outbox).toHaveLength(0);
  });
});

describe('FR-015 a stored address or guardian link with no relationship yields no recipient', () => {
  it('refuses with no recipients when the learner has no relationship for the purpose', async () => {
    const fake = fakeWith({
      links: [
        { ...activeLink(LINK_A, LEARNER_A, 'x'), purpose: 'payer_notices' },
      ],
    });
    await expect(service(fake).enqueue(TENANT, ACTOR, dto())).rejects.toThrow(
      new UnprocessableEntityException('COMM_OUTBOX_NO_RECIPIENTS'),
    );
    expect(fake.outbox).toHaveLength(0);
  });

  it('skips revoked, disputed, not-yet-effective and ended relationships and keeps the current one', async () => {
    const fake = fakeWith({
      links: [
        activeLink(LINK_A, LEARNER_A, 'p-current'),
        {
          ...activeLink('l-revoked', LEARNER_A, 'p-revoked'),
          state: 'revoked',
        },
        {
          ...activeLink('l-disputed', LEARNER_A, 'p-disputed'),
          state: 'disputed',
        },
        {
          ...activeLink('l-future', LEARNER_A, 'p-future'),
          effective_from: new Date('2999-01-01T00:00:00.000Z'),
        },
        {
          ...activeLink('l-ended', LEARNER_A, 'p-ended'),
          effective_to: new Date('2026-01-02T00:00:00.000Z'),
        },
      ],
    });
    const result = await service(fake).enqueue(
      TENANT,
      ACTOR,
      dto({ learner_refs: [LEARNER_A] }),
    );
    expect(result.queued).toBe(1);
    expect(fake.outbox[0].recipient_relationship_id).toBe(LINK_A);
  });

  it('sends one message to a guardian who holds a relationship for two learners', async () => {
    const fake = fakeWith({
      links: [
        activeLink(LINK_A, LEARNER_A, 'p-shared'),
        activeLink('l-second', LEARNER_B, 'p-shared'),
      ],
    });
    const result = await service(fake).enqueue(TENANT, ACTOR, dto());
    expect(result.queued).toBe(1);
  });
});

describe('FR-017 reservation at enqueue refuses with a registered code and queues nothing', () => {
  it('refuses with SMS_BUDGET_NOT_CONFIGURED when no budget covers now', async () => {
    const fake = fakeWith({ budget: null });
    await expect(service(fake).enqueue(TENANT, ACTOR, dto())).rejects.toThrow(
      new ForbiddenException('SMS_BUDGET_NOT_CONFIGURED'),
    );
    expect(fake.outbox).toHaveLength(0);
    expect(fake.audit).toHaveLength(0);
  });

  it('refuses the whole batch with SMS_BUDGET_EXCEEDED when the period allowance cannot hold it', async () => {
    const fake = fakeWith({ budget: { period_segment_allowance: 1 } });
    await expect(service(fake).enqueue(TENANT, ACTOR, dto())).rejects.toThrow(
      new ForbiddenException('SMS_BUDGET_EXCEEDED'),
    );
    expect(fake.outbox).toHaveLength(0);
  });

  it('counts earlier reservations and accepted segments against the allowance', async () => {
    const fake = fakeWith({ budget: { period_segment_allowance: 3 } });
    await service(fake).enqueue(TENANT, ACTOR, dto());
    await expect(
      service(fake).enqueue(
        TENANT,
        ACTOR,
        dto({ intent_id: OTHER_INTENT, learner_refs: [LEARNER_A, LEARNER_B] }),
      ),
    ).rejects.toThrow(new ForbiddenException('SMS_BUDGET_EXCEEDED'));
    expect(fake.outbox).toHaveLength(2);
  });

  it('refuses a body over the per-message segment limit', async () => {
    const fake = fakeWith({ budget: { max_segments_per_message: 1 } });
    await expect(
      service(fake).enqueue(TENANT, ACTOR, dto({ body: 'a'.repeat(200) })),
    ).rejects.toThrow(new ForbiddenException('SMS_BUDGET_EXCEEDED'));
  });

  it('never exceeds the budget under two concurrent enqueues: exactly one commits', async () => {
    // Allowance 2 segments; each batch needs 2 (two recipients). Without the budget
    // row lock both would read used = 0 and both commit.
    const fake = fakeWith({ budget: { period_segment_allowance: 2 } });
    const results = await Promise.allSettled([
      service(fake).enqueue(TENANT, ACTOR, dto()),
      service(fake).enqueue(TENANT, ACTOR, dto({ intent_id: OTHER_INTENT })),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const refused = results.find((r) => r.status === 'rejected');
    expect(refused).toMatchObject({
      reason: new ForbiddenException('SMS_BUDGET_EXCEEDED'),
    });
    expect(fake.outbox).toHaveLength(2);
    const reserved = fake.outbox.reduce(
      (sum, row) => sum + (row.reserved_segments as number),
      0,
    );
    expect(reserved).toBeLessThanOrEqual(2);
  });
});

describe('FR-024 outbox operations are capability-gated and deny by default', () => {
  it('refuses enqueue and list with COMM_CAPABILITY_NOT_GRANTED under the default deny-all source', async () => {
    const fake = fakeWith();
    const denied = service(fake, new DenyAllCommCapabilityGrants());
    await expect(denied.enqueue(TENANT, ACTOR, dto())).rejects.toThrow(
      new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED),
    );
    await expect(
      denied.list(TENANT, ACTOR, { organization_id: SCHOOL }),
    ).rejects.toThrow(new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED));
    expect(fake.outbox).toHaveLength(0);
    expect(fake.audit).toHaveLength(0);
  });

  it('treats a grant-source failure as a refusal', async () => {
    const fake = fakeWith();
    const broken = service(fake, {
      isGranted: async () => {
        throw new Error('grant store down');
      },
    });
    await expect(broken.enqueue(TENANT, ACTOR, dto())).rejects.toThrow(
      new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED),
    );
  });

  it('asks the grant source for the named school and the operation capability', async () => {
    const fake = fakeWith();
    const isGranted = jest.fn(async () => true);
    await service(fake, { isGranted }).enqueue(TENANT, ACTOR, dto());
    expect(isGranted).toHaveBeenCalledWith({
      tenantId: TENANT,
      organizationId: SCHOOL,
      actorId: ACTOR,
      capability: 'communication.outbox.enqueue',
    });
  });
});

describe('FR-023 outbox routes', () => {
  it('derives tenant and actor from the session and lists a bounded page without bodies', async () => {
    const fake = fakeWith();
    const svc = service(fake);
    await svc.enqueue(TENANT, ACTOR, dto());
    (
      fake.prisma.comm_outbox as { findMany: jest.Mock }
    ).findMany.mockImplementationOnce(async () => fake.outbox);
    const controller = new CommOutboxController(svc);
    const req = { user: { tenant_id: TENANT, sub: ACTOR } };

    const page = await controller.list(
      { organization_id: SCHOOL, limit: 1 },
      req as never,
    );

    expect(page.limit).toBe(1);
    expect(page.items).toHaveLength(1);
    expect(page.has_more).toBe(true);
    expect(JSON.stringify(page)).not.toContain(BODY);
    expect(
      (fake.prisma.comm_outbox as { findMany: jest.Mock }).findMany,
    ).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, organization_id: SCHOOL },
      }),
    );
  });
});
