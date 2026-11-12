import {
  assertConversationSendNotRestricted,
  findRestrictedMessageIds,
  isConversationSendRestricted,
  MODERATION_SEND_RESTRICTED,
  RESTRICTION_ENFORCE_CAP,
  SUPPRESS_MODERATION_RESTRICTED,
} from './comm-moderation-restriction-enforce.helper';
import { ConversationSendPolicyService } from '../../messages/conversation-send-policy.service';
import { recheckOutboxRow } from '../outbox/comm-outbox-recheck.helper';

/**
 * features/feature-09 FR-010 (BP-COMMS-MODERATION-RESTRICT-AC-001) with FR-023. A
 * restriction in force refuses its effect: a conversation_send restriction refuses the
 * restricted author's send in that conversation, and a queued delivery of a restricted
 * message is suppressed with a recorded reason. Expiry and a later restoration lift the
 * restriction; an earlier restoration does not. Undecidable lookups refuse (fail closed).
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const AUTHOR = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';
const CONV = '44444444-4444-4444-8444-444444444444';
const CONV_2 = '44444444-4444-4444-8444-444444444445';
const REPORT = '55555555-5555-4555-8555-555555555555';
const MESSAGE = '66666666-6666-4666-8666-666666666666';
const RESTRICTION_STEP = '77777777-7777-4777-8777-777777777771';
const RESTORATION_STEP = '77777777-7777-4777-8777-777777777772';
const NOW = new Date('2026-11-12T12:00:00Z');

type Row = Record<string, unknown>;

/** Minimal Prisma `where` matcher: equality, `in`, `gt`, `lte`. */
function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      const c = cond as Row;
      if ('in' in c) return (c.in as unknown[]).includes(row[key]);
      if ('gt' in c) return (row[key] as Date) > (c.gt as Date);
      if ('lte' in c) return (row[key] as Date) <= (c.lte as Date);
    }
    return row[key] === cond;
  });
}

function store(restrictions: Row[], steps: Row[]) {
  return {
    comm_moderation_restrictions: {
      findMany: jest.fn(async ({ where, take }: { where: Row; take: number }) =>
        restrictions.filter((r) => matches(r, where)).slice(0, take),
      ),
    },
    comm_moderation_steps: {
      findMany: jest.fn(async ({ where, take }: { where: Row; take: number }) =>
        steps.filter((s) => matches(s, where)).slice(0, take),
      ),
    },
  };
}

function restriction(overrides: Row = {}): Row {
  return {
    tenant_id: TENANT,
    report_id: REPORT,
    step_id: RESTRICTION_STEP,
    subject_id: AUTHOR,
    conversation_id: CONV,
    message_id: MESSAGE,
    scope: 'conversation_send',
    starts_at: new Date('2026-11-12T00:00:00Z'),
    expires_at: new Date('2026-11-13T00:00:00Z'),
    ...overrides,
  };
}

const restrictionStep = {
  id: RESTRICTION_STEP,
  tenant_id: TENANT,
  report_id: REPORT,
  seq: 3,
  kind: 'RESTRICTION',
};

describe('FR-010 conversation_send restriction', () => {
  it('is in force for the restricted author in that conversation', async () => {
    const prisma = store([restriction()], [restrictionStep]);
    await expect(
      isConversationSendRestricted(prisma as never, TENANT, AUTHOR, CONV, NOW),
    ).resolves.toBe(true);
  });

  it('does not reach another author, another conversation or another tenant', async () => {
    const prisma = store([restriction()], [restrictionStep]);
    for (const [t, s, c] of [
      [TENANT, OTHER, CONV],
      [TENANT, AUTHOR, CONV_2],
      ['99999999-9999-4999-8999-999999999999', AUTHOR, CONV],
    ]) {
      await expect(
        isConversationSendRestricted(prisma as never, t, s, c, NOW),
      ).resolves.toBe(false);
    }
  });

  it('is lifted by expiry', async () => {
    const prisma = store(
      [restriction({ expires_at: new Date('2026-11-12T11:00:00Z') })],
      [restrictionStep],
    );
    await expect(
      isConversationSendRestricted(prisma as never, TENANT, AUTHOR, CONV, NOW),
    ).resolves.toBe(false);
  });

  it('is lifted by a later restoration of the same case only', async () => {
    const later = store(
      [restriction()],
      [
        restrictionStep,
        {
          ...restrictionStep,
          id: RESTORATION_STEP,
          seq: 6,
          kind: 'RESTORATION',
        },
      ],
    );
    await expect(
      isConversationSendRestricted(later as never, TENANT, AUTHOR, CONV, NOW),
    ).resolves.toBe(false);
    const earlier = store(
      [restriction()],
      [
        { ...restrictionStep, seq: 7 },
        {
          ...restrictionStep,
          id: RESTORATION_STEP,
          seq: 2,
          kind: 'RESTORATION',
        },
      ],
    );
    await expect(
      isConversationSendRestricted(earlier as never, TENANT, AUTHOR, CONV, NOW),
    ).resolves.toBe(true);
  });

  it('refuses when the lookup overflows (fail closed)', async () => {
    const many = Array.from({ length: RESTRICTION_ENFORCE_CAP + 1 }, () =>
      restriction(),
    );
    const prisma = store(many, []);
    await expect(
      isConversationSendRestricted(prisma as never, TENANT, AUTHOR, CONV, NOW),
    ).resolves.toBe(true);
  });

  it('refuses the send with MODERATION_SEND_RESTRICTED', async () => {
    const prisma = store([restriction()], [restrictionStep]);
    await expect(
      assertConversationSendNotRestricted(
        prisma as never,
        TENANT,
        AUTHOR,
        CONV,
        NOW,
      ),
    ).rejects.toMatchObject({ code: MODERATION_SEND_RESTRICTED, status: 403 });
  });

  it('ConversationSendPolicyService refuses before any recipient read or write', async () => {
    const prisma = {
      ...store(
        [
          restriction({
            starts_at: new Date(Date.now() - 60_000),
            expires_at: new Date(Date.now() + 3_600_000),
          }),
        ],
        [restrictionStep],
      ),
      conversation_participants: { findMany: jest.fn() },
      user_roles: { findMany: jest.fn() },
      communication_role_permissions: { findMany: jest.fn() },
      comm_user_blocks: { findMany: jest.fn() },
      $queryRaw: jest.fn(),
    };
    const grants = { isGranted: jest.fn().mockResolvedValue(true) };
    const service = new ConversationSendPolicyService(
      prisma as never,
      { getSettings: jest.fn() } as never,
      grants,
    );
    await expect(
      service.assertCanSend(CONV, AUTHOR, TENANT),
    ).rejects.toMatchObject({ code: MODERATION_SEND_RESTRICTED });
    expect(prisma.conversation_participants.findMany).not.toHaveBeenCalled();
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });
});

describe('FR-010 message restriction at the delivery effect', () => {
  const messageRestriction = restriction({ scope: 'message' });

  it('finds only message-scope restrictions in force', async () => {
    const prisma = store(
      [messageRestriction, restriction({ message_id: OTHER })],
      [restrictionStep],
    );
    const found = await findRestrictedMessageIds(
      prisma as never,
      TENANT,
      [MESSAGE, OTHER],
      NOW,
    );
    expect(found.complete).toBe(true);
    expect([...found.restricted]).toEqual([MESSAGE]);
  });

  it('suppresses a queued row whose message is restricted, before any other gate', async () => {
    const prisma = {
      ...store(
        [
          restriction({
            scope: 'message',
            starts_at: new Date(NOW.getTime() - 1000),
          }),
        ],
        [restrictionStep],
      ),
      comm_recipient_relationships: { findFirst: jest.fn() },
    };
    const result = await recheckOutboxRow(
      prisma as never,
      {
        id: 'row-1',
        tenant_id: TENANT,
        organization_id: 'org-1',
        purpose: 'general',
        recipient_relationship_id: 'link-1',
        body: 'hello',
        generation: 1,
        enqueued_by: AUTHOR,
        effect_id: 'effect-1',
        message_id: MESSAGE,
      },
      NOW,
    );
    expect(result).toEqual({
      ok: false,
      reason: SUPPRESS_MODERATION_RESTRICTED,
    });
    expect(
      prisma.comm_recipient_relationships.findFirst,
    ).not.toHaveBeenCalled();
  });

  it('runs the ordinary gates when the row carries no message', async () => {
    const prisma = {
      ...store([], []),
      comm_recipient_relationships: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    const result = await recheckOutboxRow(
      prisma as never,
      {
        id: 'row-2',
        tenant_id: TENANT,
        organization_id: 'org-1',
        purpose: 'general',
        recipient_relationship_id: 'link-1',
        body: 'hello',
        generation: 1,
        enqueued_by: AUTHOR,
        effect_id: 'effect-2',
      },
      NOW,
    );
    expect(result.ok).toBe(false);
    expect(prisma.comm_moderation_restrictions.findMany).not.toHaveBeenCalled();
  });
});
