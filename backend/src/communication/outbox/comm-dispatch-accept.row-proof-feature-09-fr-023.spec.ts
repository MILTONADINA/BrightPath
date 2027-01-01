import { Test } from '@nestjs/testing';
import { DomainException } from '../../common/errors/domain.exception';
import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CommDispatchAcceptService } from './comm-dispatch-accept.service';
import { reviewedDispatchDigest } from './comm-dispatch-digest.helper';
import { CommDispatchLiveAuthority } from './comm-dispatch-live-authority';
import {
  COMM_CAPABILITY_GRANTS,
  DenyAllCommCapabilityGrants,
  type CommCapabilityGrantSource,
} from './comm-capability-grants';
import {
  assertReservationFits,
  lockActiveSmsBudget,
} from './comm-outbox-reserve.helper';
import {
  ACTOR,
  GUARDIAN_A,
  GUARDIAN_B,
  LEARNER_A,
  LEARNER_B,
  LINK_A,
  LINK_B,
  SCHOOL,
  TENANT,
  USER_A,
  USER_B,
} from './comm-outbox-fake.spec-helper';
import type { CommDispatchDto } from '../dto/comm-dispatch.dto';
import { dispatchDigest } from './comm-dispatch-accept.helper';

jest.mock('./comm-outbox-reserve.helper', () => ({
  lockActiveSmsBudget: jest.fn(),
  assertReservationFits: jest.fn(),
}));

const INTENT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const MESSAGE = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const OP_A = 'f0f0f0f0-f0f0-4f0f-8f0f-f0f0f0f0f0f0';
const OP_B = 'f1f1f1f1-f1f1-4f1f-8f1f-f1f1f1f1f1f1';
const AUDIENCE = 'a2a2a2a2-a2a2-4a2a-8a2a-a2a2a2a2a2a2';
const CONVERSATION = 'a3a3a3a3-a3a3-4a3a-8a3a-a3a3a3a3a3a3';
const SOURCE = {
  id: MESSAGE,
  content: 'Parents meeting moved to Friday at 14:00.',
  conversation_id: CONVERSATION,
};

const POLICY = {
  version: 3,
  max_bytes_per_message: 4000,
  max_segments_per_message: 10,
  period_segment_allowance: 100000,
  period_start: new Date(0),
  period_end: new Date(8640000000000000),
};

function dto(overrides: Partial<CommDispatchDto> = {}): CommDispatchDto {
  return {
    intent_id: INTENT,
    message_ref: MESSAGE,
    audience_ref: AUDIENCE,
    channels: ['sms'],
    reviewed_digest: reviewedDispatchDigest(MESSAGE, AUDIENCE, SOURCE.content),
    ...overrides,
  };
}

/** In-memory Prisma surface for one acceptance; every predicate is recorded. */
function buildPrisma(options: { prior?: unknown; links?: unknown[] } = {}) {
  const tx = {
    $queryRaw: jest.fn(async () => []),
    comm_dispatch_audiences: {
      findFirst: jest.fn(async () => ({
        id: AUDIENCE,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        // The drafter; ACTOR dispatches after the publication.
        sender_principal_id: 'a4a4a4a4-a4a4-4a4a-8a4a-a4a4a4a4a4a4',
        conversation_id: CONVERSATION,
        purpose: 'guardian_messaging',
        locale: 'en',
        published_by: 'school-named-publisher',
      })),
    },
    comm_dispatch_audience_members: {
      findMany: jest.fn(async () => [
        { recipient_relationship_id: LINK_A },
        { recipient_relationship_id: LINK_B },
      ]),
    },
    conversation_messages: { findFirst: jest.fn(async () => SOURCE) },
    conversation_participants: {
      findFirst: jest.fn(async () => ({ id: 'participant' })),
    },
    communication_language_activations: {
      findFirst: jest.fn(async () => ({ id: 'activation' })),
    },
    comm_moderation_restrictions: { findMany: jest.fn(async () => []) },
    comm_moderation_steps: { findMany: jest.fn(async () => []) },
    guardians: {
      findFirst: jest.fn(async ({ where }: { where: { id: string } }) => ({
        user_id: where.id === GUARDIAN_A ? USER_A : USER_B,
        sms_opt_in: true,
      })),
    },
    comm_user_blocks: { findMany: jest.fn(async () => []) },
    comm_preferences: { findFirst: jest.fn(async () => null) },
    students: {
      findFirst: jest.fn(async ({ where }: { where: { id: string } }) => ({
        id: where.id,
      })),
      findMany: jest.fn(async () => [{ id: LEARNER_A }, { id: LEARNER_B }]),
    },
    comm_messages: {
      findFirst: jest.fn(async () => options.prior ?? null),
      create: jest.fn(async ({ data }: { data: unknown }) => data),
    },
    comm_recipient_operations: {
      createMany: jest.fn(async () => ({ count: 2 })),
    },
    comm_outbox: {
      findFirst: jest.fn(async () => null),
      createMany: jest.fn(async () => ({ count: 2 })),
    },
    comm_recipient_relationships: {
      findMany: jest.fn(
        async () =>
          options.links ?? [
            { id: LINK_A, person_ref: GUARDIAN_A, learner_ref: LEARNER_A },
            { id: LINK_B, person_ref: GUARDIAN_B, learner_ref: LEARNER_B },
          ],
      ),
    },
    audit_logs: {
      create: jest.fn(async () => ({})),
      findFirst: jest.fn(async () => ({
        changes: { estimated_learners: 2, excluded_learners: 0 },
      })),
    },
  };
  const prisma = {
    students: {
      findMany: jest.fn(async () => [
        { id: LEARNER_A, organization_id: SCHOOL },
        { id: LEARNER_B, organization_id: SCHOOL },
      ]),
    },
    $transaction: jest.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)),
  };
  return { prisma, tx };
}

async function service(
  prisma: ReturnType<typeof buildPrisma>['prisma'],
  grants: CommCapabilityGrantSource,
) {
  const moduleRef = await Test.createTestingModule({
    providers: [
      CommDispatchAcceptService,
      {
        provide: CommDispatchLiveAuthority,
        useValue: { require: () => Promise.resolve() },
      },
      { provide: PrismaService, useValue: prisma },
      { provide: COMM_CAPABILITY_GRANTS, useValue: grants },
    ],
  }).compile();
  return moduleRef.get(CommDispatchAcceptService);
}

const GRANT_ALL: CommCapabilityGrantSource = {
  isGranted: async () => true,
};

describe('feature 09 FR-023 (acceptance half over a mocked Prisma; lease/CAS dispatch is proved by fr-023-gate-recheck.spec.ts and process death by comm-outbox-worker-death.postgres.integration.spec.ts) BP-COMMS-PROVIDER-CHANNEL-001 BP-BLUEPRINT-0301-R02-AC-001 BP-BLUEPRINT-0478-R04-AC-001 register row proof', () => {
  beforeEach(() => {
    jest.mocked(lockActiveSmsBudget).mockResolvedValue(POLICY);
    jest.mocked(assertReservationFits).mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  it('denies a dispatch without the communication.dispatch grant and writes nothing', async () => {
    const { prisma, tx } = buildPrisma();
    const svc = await service(prisma, new DenyAllCommCapabilityGrants());
    await expect(svc.accept(TENANT, ACTOR, dto())).rejects.toThrow(
      DomainException,
    );
    expect(tx.comm_messages.create).not.toHaveBeenCalled();
  });

  it('asks the grant source for the dispatch capability of the named school', async () => {
    const { prisma } = buildPrisma();
    const isGranted = jest.fn(async () => false);
    const svc = await service(prisma, { isGranted });
    await expect(svc.accept(TENANT, ACTOR, dto())).rejects.toThrow(
      DomainException,
    );
    expect(isGranted).toHaveBeenCalledWith({
      tenantId: TENANT,
      organizationId: SCHOOL,
      actorId: ACTOR,
      capability: 'communication.dispatch',
      resourceRef: AUDIENCE,
      purpose: 'guardian_messaging',
      channel: 'sms',
    });
  });

  it('scopes each learner lookup to the tenant and the backend-held audience school', async () => {
    const { prisma, tx } = buildPrisma();
    const svc = await service(prisma, GRANT_ALL);
    await svc.accept(TENANT, ACTOR, dto());
    expect(tx.students.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          deleted_at: null,
        }),
      }),
    );
    expect(tx.comm_recipient_relationships.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          purpose: 'guardian_messaging',
          state: { in: ['established', 'narrowed'] },
        }),
      }),
    );
  });

  it('refuses a learner moved out of the authorized school before acceptance', async () => {
    const { prisma, tx } = buildPrisma();
    tx.students.findFirst.mockResolvedValueOnce(null);
    const svc = await service(prisma, GRANT_ALL);
    await expect(svc.accept(TENANT, ACTOR, dto())).rejects.toThrow(
      DomainException,
    );
    expect(tx.comm_messages.create).not.toHaveBeenCalled();
    expect(tx.comm_outbox.createMany).not.toHaveBeenCalled();
  });

  it('commits the message, its operations, the outbox rows and the audit row in one transaction', async () => {
    const { prisma, tx } = buildPrisma();
    const svc = await service(prisma, GRANT_ALL);
    const result = await svc.accept(TENANT, ACTOR, dto());
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.students.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: LEARNER_A,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          deleted_at: null,
        },
      }),
    );
    expect(lockActiveSmsBudget).toHaveBeenCalledWith(
      expect.anything(),
      TENANT,
      expect.any(Date),
    );
    expect(tx.comm_messages.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        sender_principal_id: ACTOR,
        intent_id: INTENT,
        body_sanitized: 'Parents meeting moved to Friday at 14:00.',
      }),
    });
    expect(tx.comm_outbox.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          channel: 'sms',
          state: 'queued',
          batch_intent_id: INTENT,
          recipient_relationship_id: LINK_A,
          message_id: expect.any(String),
          recipient_operation_id: expect.any(String),
        }),
        expect.objectContaining({
          channel: 'sms',
          state: 'queued',
          batch_intent_id: INTENT,
          recipient_relationship_id: LINK_B,
          message_id: expect.any(String),
          recipient_operation_id: expect.any(String),
        }),
      ],
    });
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        resource_type: 'comm_message_dispatch',
        resource_id: INTENT,
        changes: expect.objectContaining({
          event: 'comm.dispatch.accepted',
          recipients: 2,
        }),
      }),
    });
    expect(result.replayed).toBe(false);
    expect(result.operation_refs).toHaveLength(2);
    expect(result.audience).toEqual({
      estimated: 2,
      committed: 2,
      excluded: 0,
      status: 'COMPLETE',
    });
  });

  it('answers a replayed intent with the same message and operation refs and writes nothing new', async () => {
    const body = 'Parents meeting moved to Friday at 14:00.';
    const prior = {
      id: MESSAGE,
      request_digest: dispatchDigest(SCHOOL, dto(), body),
      recipient_operations: [{ id: OP_A }, { id: OP_B }],
    };
    const { prisma, tx } = buildPrisma({ prior });
    const svc = await service(prisma, GRANT_ALL);
    const result = await svc.accept(TENANT, ACTOR, dto());
    expect(result).toEqual(
      expect.objectContaining({
        message_id: MESSAGE,
        replayed: true,
        operation_refs: [OP_A, OP_B],
      }),
    );
    expect(tx.comm_messages.create).not.toHaveBeenCalled();
    expect(tx.comm_outbox.createMany).not.toHaveBeenCalled();
  });

  it('refuses a reused intent whose request differs, with the registered code', async () => {
    const prior = {
      id: MESSAGE,
      request_digest: 'a'.repeat(64),
      recipient_operations: [{ id: OP_A }],
    };
    const { prisma, tx } = buildPrisma({ prior });
    const svc = await service(prisma, GRANT_ALL);
    await expect(svc.accept(TENANT, ACTOR, dto())).rejects.toThrow(
      ConflictException,
    );
    expect(tx.comm_messages.create).not.toHaveBeenCalled();
  });

  it('marks a partial audience when one learner has no current relationship for the purpose', async () => {
    const { prisma, tx } = buildPrisma({
      links: [{ id: LINK_A, person_ref: GUARDIAN_A, learner_ref: LEARNER_A }],
    });
    tx.comm_recipient_operations.createMany.mockResolvedValueOnce({ count: 1 });
    tx.comm_outbox.createMany.mockResolvedValueOnce({ count: 1 });
    const svc = await service(prisma, GRANT_ALL);
    const result = await svc.accept(TENANT, ACTOR, dto());
    expect(result.audience).toEqual({
      estimated: 2,
      committed: 1,
      excluded: 1,
      status: 'PARTIAL',
    });
  });

  it('refuses when no current relationship exists, before any message is written', async () => {
    const { prisma, tx } = buildPrisma({ links: [] });
    const svc = await service(prisma, GRANT_ALL);
    await expect(svc.accept(TENANT, ACTOR, dto())).rejects.toThrow(
      UnprocessableEntityException,
    );
    expect(tx.comm_messages.create).not.toHaveBeenCalled();
    expect(tx.comm_outbox.createMany).not.toHaveBeenCalled();
  });

  it('refuses learners of two schools in one dispatch, before any message is written', async () => {
    const { prisma, tx } = buildPrisma();
    tx.students.findFirst.mockResolvedValueOnce(null);
    const svc = await service(prisma, GRANT_ALL);
    await expect(svc.accept(TENANT, ACTOR, dto())).rejects.toThrow(
      DomainException,
    );
    expect(tx.comm_messages.create).not.toHaveBeenCalled();
  });

  it('refuses a learner outside the school before reading any relationship', async () => {
    const { prisma, tx } = buildPrisma();
    tx.comm_dispatch_audiences.findFirst.mockResolvedValueOnce(null);
    const svc = await service(prisma, GRANT_ALL);
    await expect(svc.accept(TENANT, ACTOR, dto())).rejects.toThrow(
      DomainException,
    );
    expect(tx.comm_recipient_relationships.findMany).not.toHaveBeenCalled();
  });

  it('refuses stored content that discloses sensitive detail before any write', async () => {
    const { prisma, tx } = buildPrisma();
    tx.conversation_messages.findFirst.mockResolvedValueOnce({
      ...SOURCE,
      content: 'Your child owes an outstanding fee balance of 500.',
    });
    const svc = await service(prisma, GRANT_ALL);
    await expect(svc.accept(TENANT, ACTOR, dto())).rejects.toThrow(
      DomainException,
    );
    expect(tx.comm_messages.create).not.toHaveBeenCalled();
  });

  it('refuses empty stored content before any write', async () => {
    const { prisma, tx } = buildPrisma();
    tx.conversation_messages.findFirst.mockResolvedValueOnce({
      ...SOURCE,
      content: '   ',
    });
    const svc = await service(prisma, GRANT_ALL);
    await expect(svc.accept(TENANT, ACTOR, dto())).rejects.toThrow(
      DomainException,
    );
    expect(tx.comm_messages.create).not.toHaveBeenCalled();
  });
});
