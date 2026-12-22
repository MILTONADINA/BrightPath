/**
 * FR-014 (BP-MESSAGE-RETRACT-001 / BP-MESSAGE-RETRACT-AC-001): a retraction
 * updates every permitted view idempotently while held safeguarding evidence
 * survives; the requester cannot delete another participant's record or
 * fabricate a provider cancellation.
 */
const mockGate = { open: false };
jest.mock(
  '../../common/capabilities/durable-process-release-comms.capabilities',
  () => {
    const actual = jest.requireActual(
      '../../common/capabilities/durable-process-release-comms.capabilities',
    );
    return {
      ...actual,
      assertDurableCommsOperationAdmitted: (capability: string) => {
        if (!mockGate.open)
          actual.assertDurableCommsOperationAdmitted(capability);
      },
      assertDurableProcessCapability: (capability: string, roles: string[]) => {
        if (!mockGate.open)
          actual.assertDurableProcessCapability(capability, roles);
      },
    };
  },
);

import { MessageVersionsService } from './message-versions.service';
import { ErrorCode } from '../../common/errors/error-codes';
import { asPrisma } from '../../release-control/governed/testing/governed-memory.spec-helper';

const TENANT = '00000000-0000-4000-8000-000000000001';
const ORG = '00000000-0000-4000-8000-000000000a01';
const SENDER = '00000000-0000-4000-8000-000000000b01';
const OTHER = '00000000-0000-4000-8000-000000000b02';
const MSG = '00000000-0000-4000-8000-000000000c01';
const CONV = '00000000-0000-4000-8000-000000000e01';
const INTENT = '00000000-0000-4000-8000-000000000d01';

function makePrisma() {
  const versions: Record<string, unknown>[] = [];
  const message = {
    id: MSG,
    tenant_id: TENANT,
    conversation_id: CONV,
    sender_id: SENDER,
    content: 'Something to retract',
    attachments: [],
    is_deleted: false,
  };
  const prisma = {
    message,
    versions,
    conversation_messages: {
      findFirst: jest
        .fn()
        .mockImplementation(() => Promise.resolve({ ...message })),
      updateMany: jest.fn().mockImplementation(({ data }) => {
        Object.assign(message, data);
        return Promise.resolve({ count: 1 });
      }),
      update: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    conversation_participants: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ user_id: SENDER }, { user_id: OTHER }]),
      findFirst: jest.fn().mockResolvedValue({ id: 'p1' }),
      update: jest.fn(),
      deleteMany: jest.fn(),
    },
    profiles: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: ORG }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'teacher', organization_id: ORG }]),
    },
    evidence_holds: { findFirst: jest.fn().mockResolvedValue(null) },
    notifications: { updateMany: jest.fn(), deleteMany: jest.fn() },
    message_versions: {
      findFirst: jest.fn().mockImplementation(() => {
        const sorted = [...versions].sort(
          (a, b) => (b.version_no as number) - (a.version_no as number),
        );
        return Promise.resolve(sorted[0] ?? null);
      }),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockImplementation(({ data }) => {
        const row = {
          id: `mv-${versions.length + 1}`,
          created_at: new Date(),
          evidence_held: false,
          ...data,
        };
        versions.push(row);
        return Promise.resolve(row);
      }),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn(),
    // The row lock a retraction takes first (feature 55 GR-12).
    $queryRaw: jest.fn().mockResolvedValue([]),
  };
  prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
    fn(prisma),
  );
  return prisma;
}

const sender = { id: SENDER, tenantId: TENANT };

describe('FR-014 message retract', () => {
  beforeEach(() => {
    mockGate.open = true;
  });

  it('is denied by release admission before any domain read (LB-07-COMMS)', async () => {
    mockGate.open = false;
    const prisma = makePrisma();
    await expect(
      new MessageVersionsService(prisma as never).retract(MSG, INTENT, sender),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('retracts the projection for every view and keeps the original as evidence', async () => {
    const prisma = makePrisma();
    const result = await new MessageVersionsService(prisma as never).retract(
      MSG,
      INTENT,
      sender,
    );
    expect(result).toMatchObject({
      retracted: true,
      version: 2,
      evidence_preserved: true,
      provider_cancellation: 'NOT_ATTEMPTED',
      replayed: false,
    });
    expect(prisma.message.is_deleted).toBe(true);
    expect(prisma.message.content).toBe('Something to retract');
    expect(prisma.versions[0]).toMatchObject({
      kind: 'ORIGINAL',
      content: 'Something to retract',
    });
    expect(prisma.versions[1]).toMatchObject({
      kind: 'RETRACTION',
      content: null,
    });
  });

  it('is idempotent: a second retraction returns the same committed retraction', async () => {
    const prisma = makePrisma();
    const service = new MessageVersionsService(prisma as never);
    await service.retract(MSG, INTENT, sender);
    const again = await service.retract(MSG, INTENT, sender);
    expect(again).toMatchObject({ replayed: true, version: 2 });
    expect(prisma.versions).toHaveLength(2);
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('held safeguarding evidence survives the retraction', async () => {
    const prisma = makePrisma();
    prisma.evidence_holds.findFirst.mockResolvedValue({ id: 'hold-1' });
    const result = await new MessageVersionsService(prisma as never).retract(
      MSG,
      INTENT,
      sender,
    );
    expect(result.evidence_held).toBe(true);
    expect(prisma.versions[1]).toMatchObject({ evidence_held: true });
    expect(prisma.versions[0]).toMatchObject({
      content: 'Something to retract',
    });
    expect(prisma.evidence_holds.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: TENANT }),
      }),
    );
  });

  it("cannot retract or delete another participant's message", async () => {
    const prisma = makePrisma();
    await expect(
      new MessageVersionsService(prisma as never).retract(MSG, INTENT, {
        id: OTHER,
        tenantId: TENANT,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    expect(prisma.message.is_deleted).toBe(false);
    expect(prisma.versions).toHaveLength(0);
  });

  it('deletes no record and cancels no provider send', async () => {
    const prisma = makePrisma();
    await new MessageVersionsService(prisma as never).retract(
      MSG,
      INTENT,
      sender,
    );
    for (const fn of [
      prisma.conversation_messages.delete,
      prisma.conversation_messages.deleteMany,
      prisma.conversation_participants.update,
      prisma.conversation_participants.deleteMany,
      prisma.message_versions.delete,
      prisma.message_versions.deleteMany,
      prisma.notifications.updateMany,
      prisma.notifications.deleteMany,
    ]) {
      expect(fn).not.toHaveBeenCalled();
    }
    expect(prisma.conversation_messages.updateMany).toHaveBeenCalledWith({
      where: { id: MSG, tenant_id: TENANT, sender_id: SENDER },
      data: expect.objectContaining({ is_deleted: true }),
    });
  });

  it('a retracted message cannot be edited afterwards', async () => {
    const prisma = makePrisma();
    const service = new MessageVersionsService(prisma as never);
    await service.retract(MSG, INTENT, sender);
    await expect(
      service.edit(
        MSG,
        { body: 'x', baseVersion: 2, intentId: undefined },
        sender,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
  });

  // ── Feature 55 GR-12: a hold published during a retraction is not missed ──

  it('locks the message row before it reads anything (GR-12)', async () => {
    const prisma = makePrisma();
    await new MessageVersionsService(asPrisma(prisma)).retract(
      MSG,
      INTENT,
      sender,
    );
    const [sql, ...values] = prisma.$queryRaw.mock.calls[0];
    expect(sql.join('?')).toMatch(/conversation_messages[\s\S]*FOR UPDATE/);
    expect(values).toEqual([MSG, TENANT]);
    const locked = prisma.$queryRaw.mock.invocationCallOrder[0];
    for (const read of [
      prisma.conversation_messages.findFirst,
      prisma.evidence_holds.findFirst,
    ])
      expect(read.mock.invocationCallOrder[0]).toBeGreaterThan(locked);
    // A snapshot taken before the lock wait would hide the committed hold.
    expect(prisma.$transaction.mock.calls[0][1]).toEqual({
      isolationLevel: 'ReadCommitted',
    });
  });

  it('does not miss a hold published between its read and its write (GR-12)', async () => {
    const prisma = makePrisma();
    let rowLocked = false;
    const waiting: (() => void)[] = [];
    const holds: string[] = [];
    let heldAtWrite: boolean | undefined;
    /** A hold publication: it takes the message row lock, then inserts. */
    const publishHold = () => {
      const insert = () => holds.push('hold-1');
      if (rowLocked) waiting.push(insert);
      else insert();
    };
    prisma.$queryRaw.mockImplementation(() => {
      rowLocked = true;
      return Promise.resolve([]);
    });
    prisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) => {
        try {
          return await fn(prisma);
        } finally {
          rowLocked = false;
          waiting.splice(0).forEach((insert) => insert());
        }
      },
    );
    prisma.evidence_holds.findFirst.mockImplementation(() => {
      const found = holds.length ? { id: holds[0] } : null;
      publishHold();
      return Promise.resolve(found);
    });
    prisma.conversation_messages.updateMany.mockImplementation(() => {
      heldAtWrite = holds.length > 0;
      return Promise.resolve({ count: 1 });
    });
    const result = await new MessageVersionsService(asPrisma(prisma)).retract(
      MSG,
      INTENT,
      sender,
    );
    expect(heldAtWrite).toBe(result.evidence_held);
    expect(holds).toEqual(['hold-1']);
  });
});
