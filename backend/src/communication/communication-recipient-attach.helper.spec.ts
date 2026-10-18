import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { attachCommunicationRecipientsAtomically } from './communication-recipient-attach.helper';
import { RecipientType } from './dto/communications.dto';

const TENANT = '11111111-1111-4111-8111-111111111111';
const COMMUNICATION = '22222222-2222-4222-8222-222222222222';
const RECIPIENT = '33333333-3333-4333-8333-333333333333';
const ACTOR = {
  userId: '44444444-4444-4444-8444-444444444444',
  organizationScope: {
    tenantWide: false,
    organizationIds: ['55555555-5555-4555-8555-555555555555'],
  },
};

const deferred = () => {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

const sqlText = (statement: unknown): string =>
  (statement as { strings: readonly string[] }).strings.join(' ');

describe('attachCommunicationRecipientsAtomically', () => {
  it('rejects an unauthorized ID without inserting a null or partial row', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: COMMUNICATION }]),
      profiles: {
        findMany: jest.fn().mockResolvedValue([{ id: RECIPIENT }]),
      },
      students: { findMany: jest.fn().mockResolvedValue([]) },
      staff: { findMany: jest.fn().mockResolvedValue([]) },
      guardians: { findMany: jest.fn().mockResolvedValue([]) },
      communication_recipients: { createMany: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn((work: (client: unknown) => unknown) => work(tx)),
    } as unknown as PrismaService;

    await expect(
      attachCommunicationRecipientsAtomically(
        prisma,
        TENANT,
        COMMUNICATION,
        [
          {
            recipient_id: RECIPIENT,
            recipient_type: RecipientType.PARENT,
          },
        ],
        ACTOR,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.communication_recipients.createMany).not.toHaveBeenCalled();

    const lockSql = sqlText(tx.$queryRaw.mock.calls[0][0]);
    expect(lockSql).toContain("communication.status = 'draft'");
    expect(lockSql).toContain('communication.sender_id');
    expect(lockSql).toContain('FOR UPDATE OF communication');
  });

  it('holds the draft lock across authorization and insert before send can claim it', async () => {
    const authorizationStarted = deferred();
    const continueAuthorization = deferred();
    const lockReleased = deferred();
    const storedRecipients: Array<Record<string, unknown>> = [];
    let draftLocked = false;

    const tx = {
      $queryRaw: jest.fn().mockImplementation(async (statement: unknown) => {
        draftLocked = sqlText(statement).includes(
          'FOR UPDATE OF communication',
        );
        return [{ id: COMMUNICATION }];
      }),
      profiles: {
        findMany: jest.fn().mockImplementation(async () => {
          authorizationStarted.resolve();
          await continueAuthorization.promise;
          return [{ id: RECIPIENT }];
        }),
      },
      students: { findMany: jest.fn().mockResolvedValue([]) },
      staff: { findMany: jest.fn().mockResolvedValue([]) },
      guardians: {
        findMany: jest.fn().mockResolvedValue([{ user_id: RECIPIENT }]),
      },
      communication_recipients: {
        createMany: jest.fn().mockImplementation(async ({ data }) => {
          storedRecipients.push(...data);
          return { count: data.length };
        }),
      },
    };
    const prisma = {
      $transaction: jest.fn(async (work: (client: unknown) => unknown) => {
        try {
          return await work(tx);
        } finally {
          draftLocked = false;
          lockReleased.resolve();
        }
      }),
    } as unknown as PrismaService;

    const attach = attachCommunicationRecipientsAtomically(
      prisma,
      TENANT,
      COMMUNICATION,
      [
        {
          recipient_id: RECIPIENT,
          recipient_type: RecipientType.PARENT,
        },
      ],
      ACTOR,
    );
    await authorizationStarted.promise;

    let recipientsSeenBySend: number | undefined;
    const simulatedSend = (async () => {
      if (draftLocked) await lockReleased.promise;
      recipientsSeenBySend = storedRecipients.length;
    })();
    await Promise.resolve();
    expect(recipientsSeenBySend).toBeUndefined();

    continueAuthorization.resolve();
    await expect(attach).resolves.toEqual({ added: 1 });
    await simulatedSend;
    expect(recipientsSeenBySend).toBe(1);
    expect(storedRecipients[0]).toMatchObject({
      tenant_id: TENANT,
      communication_id: COMMUNICATION,
      recipient_id: RECIPIENT,
      recipient_type: RecipientType.PARENT,
    });
  });
});
