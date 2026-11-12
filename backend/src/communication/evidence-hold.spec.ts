import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { CreateEvidenceHoldDto } from './dto/evidence-hold.dto';
import { EvidenceHoldController } from './evidence-hold.controller';
import { EvidenceHoldService } from './evidence-hold.service';
import { evidenceHoldDigest } from './evidence-hold-rules.helper';

/**
 * features/feature-09 FR-004 (BP-COMMS-EVIDENCE-PRESERVE-001,
 * BP-COMMS-EVIDENCE-PRESERVE-AC-001). Drives EvidenceHoldService with a Prisma stub
 * and checks the controller's role metadata.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '22222222-2222-4222-8222-222222222222';
const ADMIN = '33333333-3333-4333-8333-333333333333';
const CONVERSATION = '44444444-4444-4444-8444-444444444444';
const MESSAGE = '55555555-5555-4555-8555-555555555555';
const SENDER = '66666666-6666-4666-8666-666666666666';
const HOLD_INTENT = '77777777-7777-4777-8777-777777777777';
const REPLAY_INTENT = '88888888-8888-4888-8888-888888888888';
const ORIGINAL_BODY = 'Asked to meet after school about the bruise on Ama';
const FUTURE = '2099-01-01T00:00:00.000Z';

function dto(
  overrides: Partial<CreateEvidenceHoldDto> = {},
): CreateEvidenceHoldDto {
  return {
    intent_id: HOLD_INTENT,
    conversation_id: CONVERSATION,
    message_id: MESSAGE,
    purpose: 'safeguarding',
    hold_kind: 'legal_hold',
    ...overrides,
  };
}

interface Options {
  message?: Record<string, unknown> | null;
  replay?: Record<string, unknown> | null;
}

function harness(options: Options = {}) {
  const message =
    options.message === undefined
      ? {
          id: MESSAGE,
          conversation_id: CONVERSATION,
          sender_id: SENDER,
          content: ORIGINAL_BODY,
        }
      : options.message;
  const tx = {
    comm_evidence_holds: {
      findFirst: jest.fn(async () => options.replay ?? null),
      create: jest.fn(async (args: { data: Record<string, unknown> }) => ({
        id: 'hold-1',
        created_at: new Date('2026-11-10T00:00:00.000Z'),
        hold_until: null,
        ...args.data,
      })),
    },
    conversation_messages: {
      findFirst: jest.fn(async () => message),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    comm_evidence_snapshots: {
      create: jest.fn(
        async (args: { data: Record<string, unknown> }) => args.data,
      ),
    },
    audit_logs: { create: jest.fn(async () => ({})) },
  };
  const prisma = {
    $transaction: jest.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)),
  };
  return {
    tx,
    service: new EvidenceHoldService(prisma as never),
  };
}

describe('FR-004 BP-COMMS-EVIDENCE-PRESERVE-AC-001 evidence hold', () => {
  it('places a legal hold, snapshots the message content and audits in one transaction', async () => {
    const { tx, service } = harness();
    const result = await service.place(TENANT, ADMIN, dto());

    expect(result).toMatchObject({
      id: 'hold-1',
      message_id: MESSAGE,
      purpose: 'safeguarding',
      hold_kind: 'legal_hold',
      hold_until: null,
    });
    expect(tx.comm_evidence_holds.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: TENANT, intent_id: HOLD_INTENT },
    });
    expect(tx.comm_evidence_snapshots.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        hold_id: 'hold-1',
        message_id: MESSAGE,
        sender_id: SENDER,
        content: ORIGINAL_BODY,
        content_digest: expect.stringMatching(/^[0-9a-f]{64}$/),
      }),
    });
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        user_id: ADMIN,
        action: 'CREATE',
        resource_type: 'communication_evidence_hold',
        resource_id: 'hold-1',
      }),
    });
  });

  it('never edits, retracts or deletes the live message, so the held copy cannot be destroyed through it', async () => {
    const { tx, service } = harness();
    await service.place(TENANT, ADMIN, dto());

    expect(tx.conversation_messages.update).not.toHaveBeenCalled();
    expect(tx.conversation_messages.updateMany).not.toHaveBeenCalled();
    expect(tx.conversation_messages.delete).not.toHaveBeenCalled();
    expect(tx.conversation_messages.deleteMany).not.toHaveBeenCalled();
  });

  it('reads the message only inside the caller tenant and the stated conversation', async () => {
    const { tx, service } = harness();
    await service.place(OTHER_TENANT, ADMIN, dto());
    expect(tx.conversation_messages.findFirst).toHaveBeenCalledWith({
      where: {
        id: MESSAGE,
        conversation_id: CONVERSATION,
        tenant_id: OTHER_TENANT,
      },
      select: expect.any(Object),
    });
  });

  it('refuses a message outside the tenant or conversation with no hold written', async () => {
    const { tx, service } = harness({ message: null });
    await expect(service.place(TENANT, ADMIN, dto())).rejects.toThrow(
      NotFoundException,
    );
    expect(tx.comm_evidence_holds.create).not.toHaveBeenCalled();
    expect(tx.comm_evidence_snapshots.create).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('refuses a legal hold that also names an expiry', async () => {
    const { tx, service } = harness();
    await expect(
      service.place(TENANT, ADMIN, dto({ hold_until: FUTURE })),
    ).rejects.toThrow(BadRequestException);
    expect(tx.comm_evidence_holds.create).not.toHaveBeenCalled();
  });

  it('refuses a time-limited hold with no expiry, or with an expiry already passed', async () => {
    const { tx, service } = harness();
    await expect(
      service.place(TENANT, ADMIN, dto({ hold_kind: 'time_limited' })),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.place(
        TENANT,
        ADMIN,
        dto({
          hold_kind: 'time_limited',
          hold_until: '2001-01-01T00:00:00.000Z',
        }),
      ),
    ).rejects.toThrow(BadRequestException);
    expect(tx.comm_evidence_holds.create).not.toHaveBeenCalled();
  });

  it('accepts a time-limited hold with a future expiry and stores it', async () => {
    const { tx, service } = harness();
    const result = await service.place(
      TENANT,
      ADMIN,
      dto({ hold_kind: 'time_limited', hold_until: FUTURE }),
    );
    expect(result.hold_kind).toBe('time_limited');
    expect(tx.comm_evidence_holds.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        hold_kind: 'time_limited',
        hold_until: new Date(FUTURE),
      }),
    });
  });

  it('replays the same intent without a second snapshot, and refuses reuse with other content', async () => {
    const stored = {
      id: 'hold-0',
      tenant_id: TENANT,
      intent_id: REPLAY_INTENT,
      message_id: MESSAGE,
      purpose: 'safeguarding',
      hold_kind: 'legal_hold',
      hold_until: null,
      placed_by: ADMIN,
      created_at: new Date('2026-11-10T00:00:00.000Z'),
      request_digest: evidenceHoldDigest(dto({ intent_id: REPLAY_INTENT })),
    };
    const { tx, service } = harness({ replay: stored });
    const replayed = await service
      .place(TENANT, ADMIN, dto({ intent_id: REPLAY_INTENT }))
      .catch((e: unknown) => e);
    expect(replayed).toMatchObject({ id: 'hold-0' });
    expect(tx.comm_evidence_snapshots.create).not.toHaveBeenCalled();

    await expect(
      service.place(
        TENANT,
        ADMIN,
        dto({ intent_id: REPLAY_INTENT, purpose: 'dispute' }),
      ),
    ).rejects.toThrow(ConflictException);
    expect(tx.comm_evidence_snapshots.create).not.toHaveBeenCalled();
  });
});

describe('FR-004 BP-COMMS-EVIDENCE-PRESERVE-AC-001 authority', () => {
  it('is reachable only by PLATFORM_ADMIN; school and moderator roles are not admitted', () => {
    const roles = Reflect.getMetadata(
      ROLES_KEY,
      EvidenceHoldController.prototype.place,
    );
    expect(roles).toEqual([UserRole.PLATFORM_ADMIN]);
  });
});
