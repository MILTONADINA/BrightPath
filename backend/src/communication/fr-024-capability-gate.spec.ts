import { ForbiddenException } from '@nestjs/common';
import { ConversationSendPolicyService } from '../messages/conversation-send-policy.service';
import type { CommunicationSettingsService } from './communication-settings.service';
import { CommPreferenceService } from './comm-preference.service';
import { MessageReportService } from './message-report.service';
import {
  COMM_CAPABILITY_NOT_GRANTED,
  DenyAllCommCapabilityGrants,
  type CommCapabilityGrantSource,
  type CommCapabilityRequest,
} from './outbox/comm-capability-grants';
import { UserBlockService } from './user-block.service';

/**
 * features/feature-09 FR-024. Every send, block, report and preference change is
 * authorized by an explicit capability plus the current relationship, resource and
 * purpose. A role label never grants it and the legacy communication_role_permissions
 * matrix is not the authority: it may only narrow a granted send.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';
const CONV = '44444444-4444-4444-8444-444444444444';
const MSG = '55555555-5555-4555-8555-555555555555';
const INTENT = '66666666-6666-4666-8666-666666666666';

function recordingGrants(answer: boolean | Error) {
  const requests: CommCapabilityRequest[] = [];
  const source: CommCapabilityGrantSource = {
    isGranted: (request) => {
      requests.push(request);
      return answer instanceof Error
        ? Promise.reject(answer)
        : Promise.resolve(answer);
    },
  };
  return { source, requests };
}

function sendPrisma(matrixRows: unknown[] = []) {
  return {
    conversation_participants: {
      findMany: jest
        .fn()
        .mockResolvedValueOnce([{ id: 'p-1', user_id: OTHER }])
        .mockResolvedValue([]),
    },
    comm_user_blocks: { findMany: jest.fn().mockResolvedValue([]) },
    profiles: { findMany: jest.fn().mockResolvedValue([{ id: OTHER }]) },
    // FR-010: no conversation_send moderation restriction is in force.
    comm_moderation_restrictions: { findMany: jest.fn().mockResolvedValue([]) },
    user_roles: {
      findMany: jest.fn(async ({ where }: { where: { user_id: unknown } }) =>
        typeof where.user_id === 'string'
          ? [{ role: 'admin', organization_id: null }]
          : [{ user_id: OTHER, role: 'teacher' }],
      ),
    },
    communication_role_permissions: {
      findMany: jest.fn().mockResolvedValue(matrixRows),
    },
    $queryRaw: jest.fn().mockResolvedValue([]),
  };
}

const settings = {
  getSettings: jest.fn().mockResolvedValue({
    parents_can_message_teachers: true,
    parents_can_message_principal: true,
    teachers_can_message_parents: true,
  }),
} as unknown as CommunicationSettingsService;

function sendPolicy(
  prisma: ReturnType<typeof sendPrisma>,
  grants: CommCapabilityGrantSource,
) {
  return new ConversationSendPolicyService(prisma as never, settings, grants);
}

async function expectNotGranted(promise: Promise<unknown>): Promise<void> {
  await expect(promise).rejects.toBeInstanceOf(ForbiddenException);
  await expect(promise).rejects.toThrow(COMM_CAPABILITY_NOT_GRANTED);
}

describe('FR-024 conversation send capability', () => {
  it('refuses a send under the default deny-all grant source before any read', async () => {
    const prisma = sendPrisma();
    await expectNotGranted(
      sendPolicy(prisma, new DenyAllCommCapabilityGrants()).assertCanSend(
        CONV,
        ACTOR,
        TENANT,
      ),
    );
    expect(prisma.conversation_participants.findMany).not.toHaveBeenCalled();
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('does not let an unconfigured role matrix or an admin role label grant a send', async () => {
    // An empty matrix used to allow every role; it is no longer a grant.
    const prisma = sendPrisma([]);
    await expectNotGranted(
      sendPolicy(prisma, recordingGrants(false).source).assertCanSend(
        CONV,
        ACTOR,
        TENANT,
      ),
    );
    expect(
      prisma.communication_role_permissions.findMany,
    ).not.toHaveBeenCalled();
  });

  it('asks for communication.message.send for the server-derived sender', async () => {
    const grants = recordingGrants(true);
    await sendPolicy(sendPrisma(), grants.source).assertCanSend(
      CONV,
      ACTOR,
      TENANT,
    );
    expect(grants.requests).toEqual([
      {
        tenantId: TENANT,
        organizationId: null,
        actorId: ACTOR,
        capability: 'communication.message.send',
      },
    ]);
  });

  it('keeps the matrix only as a narrowing limit after a grant', async () => {
    const prisma = sendPrisma([
      {
        role: 'admin',
        channel: 'in_app',
        can_send: false,
        can_broadcast: false,
        requires_approval: false,
        daily_limit: null,
      },
    ]);
    await expect(
      sendPolicy(prisma, recordingGrants(true).source).assertCanSend(
        CONV,
        ACTOR,
        TENANT,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('gates starting a conversation with the same capability', async () => {
    const prisma = sendPrisma();
    await expectNotGranted(
      sendPolicy(
        prisma,
        new DenyAllCommCapabilityGrants(),
      ).assertCanStartConversation([OTHER], ACTOR, TENANT),
    );
  });

  it('refuses when the grant source fails', async () => {
    await expectNotGranted(
      sendPolicy(
        sendPrisma(),
        recordingGrants(new Error('source down')).source,
      ).assertCanSend(CONV, ACTOR, TENANT),
    );
  });
});

function untouchedPrisma() {
  const fail = () => {
    throw new Error('no read may happen before the capability check');
  };
  return new Proxy(
    {},
    { get: () => new Proxy(fail, { get: () => fail, apply: fail }) },
  );
}

describe('FR-024 block, report and preference capabilities', () => {
  it('refuses a block and a lift without being able to message', async () => {
    const grants = recordingGrants(false);
    const service = new UserBlockService(
      untouchedPrisma() as never,
      grants.source,
    );
    await expectNotGranted(
      service.block(TENANT, ACTOR, { blockee_id: OTHER, intent_id: INTENT }),
    );
    await expectNotGranted(
      service.lift(TENANT, ACTOR, MSG, { base_version: 1 } as never),
    );
    expect(grants.requests.map((r) => r.capability)).toEqual([
      'communication.message.send',
      'communication.message.send',
    ]);
    expect(grants.requests.every((r) => r.actorId === ACTOR)).toBe(true);
  });

  it('refuses a report without being able to message, even for a participant', async () => {
    const grants = recordingGrants(false);
    const service = new MessageReportService(
      untouchedPrisma() as never,
      grants.source,
    );
    await expectNotGranted(
      service.create(TENANT, ACTOR, {
        conversation_id: CONV,
        message_id: MSG,
        intent_id: INTENT,
      } as never),
    );
    expect(grants.requests[0].capability).toBe('communication.message.send');
  });

  it('refuses a preference write without being able to message', async () => {
    const grants = recordingGrants(false);
    const service = new CommPreferenceService(
      untouchedPrisma() as never,
      grants.source,
    );
    await expectNotGranted(
      service.set(TENANT, ACTOR, { person_ref: OTHER } as never),
    );
    expect(grants.requests[0].capability).toBe('communication.message.send');
  });
});
