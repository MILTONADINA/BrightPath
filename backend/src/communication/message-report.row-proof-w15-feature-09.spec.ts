import {
  ForbiddenException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { MessageReportService } from './message-report.service';
import {
  CreateMessageReportDto,
  MESSAGE_REPORT_PURPOSES,
  MESSAGE_REPORT_REASONS,
} from './dto/message-report.dto';

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '11111111-1111-4111-8111-111111111112';
const CONV = '22222222-2222-4222-8222-222222222222';
const MSG = '33333333-3333-4333-8333-333333333333';
const REPORTER = '44444444-4444-4444-8444-444444444444';
const SENDER = '55555555-5555-4555-8555-555555555555';
const OUTSIDER = '66666666-6666-4666-8666-666666666666';
const INTENT = '99999999-9999-4999-8999-999999999999';

const MESSAGE = {
  id: MSG,
  conversation_id: CONV,
  tenant_id: TENANT,
  sender_id: SENDER,
  content: 'safeguarding-canary-body',
  created_at: new Date('2026-11-10T09:00:00Z'),
};

const matches = (
  row: Record<string, unknown>,
  where: Record<string, unknown>,
) => Object.entries(where).every(([k, v]) => row[k] === v);

/** In-memory twin of the four tables the report path touches. */
function fakePrisma() {
  const reports: Array<Record<string, unknown>> = [];
  const audits: Array<Record<string, unknown>> = [];
  const messageWrites: string[] = [];
  const participants: Array<Record<string, unknown>> = [
    {
      id: 'participant-1',
      conversation_id: CONV,
      user_id: REPORTER,
      tenant_id: TENANT,
      left_at: null,
    },
    {
      id: 'participant-2',
      conversation_id: CONV,
      user_id: SENDER,
      tenant_id: TENANT,
      left_at: null,
    },
  ];
  let seq = 0;
  const prisma: Record<string, any> = {
    conversation_participants: {
      findFirst: jest.fn(
        async ({ where }: any) =>
          participants.find((r) => matches(r, where)) ?? null,
      ),
    },
    conversation_messages: {
      findFirst: jest.fn(async ({ where }: any) =>
        matches(MESSAGE, where) ? MESSAGE : null,
      ),
      update: jest.fn(async () => {
        messageWrites.push('update');
        return MESSAGE;
      }),
      updateMany: jest.fn(async () => {
        messageWrites.push('updateMany');
        return { count: 0 };
      }),
    },
    comm_message_reports: {
      findFirst: jest.fn(
        async ({ where }: any) =>
          reports.find((r) => matches(r, where)) ?? null,
      ),
      create: jest.fn(async ({ data }: any) => {
        if (reports.some((r) => r.intent_id === data.intent_id)) {
          const err = Object.assign(new Error('unique'), { code: 'P2002' });
          throw err;
        }
        const row = {
          id: `report-${++seq}`,
          created_at: new Date('2026-11-10T10:00:00Z'),
          ...data,
        };
        reports.push(row);
        return row;
      }),
    },
    audit_logs: {
      create: jest.fn(async ({ data }: any) => {
        audits.push(data);
        return data;
      }),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  return { prisma, reports, audits, messageWrites };
}

const dto = (overrides: Record<string, unknown> = {}) =>
  plainToInstance(CreateMessageReportDto, {
    intent_id: INTENT,
    conversation_id: CONV,
    message_id: MSG,
    purpose: 'safeguarding',
    reason_code: 'safeguarding_concern',
    ...overrides,
  });

/**
 * features/feature-09 FR-016 (BP-COMMS-REPORT-001, BP-COMMS-REPORT-AC-001) over
 * the real MessageReportService: one report of one message, reporter-scoped,
 * duplicate-collapsing, intent-bound, and never a finding or a message change.
 * Only Prisma and the capability source are faked.
 */
describe('feature 09 FR-016 NOT_PROVEN (this file drives report filing only; decision, appeal and restoration are not exercised here) row proof', () => {
  it('BP-COMMS-REPORT-001 FR-016 NOT_PROVEN (BP-BLUEPRINT-0296-R02-AC-001: the appeal restoration of the version an upheld outcome names has no backend read path, so a message_version remedy is refused): a participant reports one message for an approved purpose with a content digest and no content copy; a non-participant, the sender of that message and a foreign tenant are refused, a duplicate collapses, a reused intent with a different body conflicts, reads are reporter-only and the message priority is never touched', async () => {
    expect([...MESSAGE_REPORT_PURPOSES]).toEqual(['abuse', 'safeguarding']);
    expect(MESSAGE_REPORT_REASONS).toContain('safeguarding_concern');

    let allowed = true;
    const grants = { isGranted: async () => allowed };
    const { prisma, reports, audits, messageWrites } = fakePrisma();
    const service = new MessageReportService(prisma as never, grants);

    // Deny by default: no grant, no report, no read.
    allowed = false;
    await expect(
      service.create(TENANT, REPORTER, dto() as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.conversation_participants.findFirst).not.toHaveBeenCalled();

    allowed = true;
    // Only a current participant may report the conversation's message.
    await expect(
      service.create(TENANT, OUTSIDER, dto() as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    // The sender cannot report their own message; that is not a finding.
    await expect(
      service.create(
        TENANT,
        SENDER,
        dto({ purpose: 'abuse', reason_code: 'harassment' }) as never,
      ),
    ).rejects.toThrow('REPORT_OWN_MESSAGE_REFUSED');
    expect(reports).toHaveLength(0);

    const created = await service.create(TENANT, REPORTER, dto() as never);
    expect(created).toMatchObject({
      conversation_id: CONV,
      message_id: MSG,
      purpose: 'safeguarding',
      reason_code: 'safeguarding_concern',
      status: 'open',
    });
    // Response never carries the reporter, the content or the digest.
    expect(Object.keys(created).sort()).toEqual([
      'conversation_id',
      'created_at',
      'id',
      'message_id',
      'purpose',
      'reason_code',
      'status',
    ]);
    const stored = reports[0];
    expect(stored.reporter_id).toBe(REPORTER);
    // Evidence minimum: a digest, not a copy of the content.
    expect(typeof stored.evidence_digest).toBe('string');
    expect(JSON.stringify(stored)).not.toContain(MESSAGE.content);
    expect(audits).toHaveLength(1);

    // A second open report by the same reporter on the same message collapses.
    const duplicate = await service.create(
      TENANT,
      REPORTER,
      dto({ intent_id: '99999999-9999-4999-8999-999999999998' }) as never,
    );
    expect(duplicate.id).toBe(created.id);
    expect(reports).toHaveLength(1);

    // The same intent with a different body is a conflict, never a replay.
    await expect(
      service.create(TENANT, REPORTER, dto({ reason_code: 'threat' }) as never),
    ).rejects.toBeInstanceOf(ConflictException);

    // Reads are limited to the reporter's own report in its own tenant.
    await expect(
      service.get(TENANT, OUTSIDER, created.id),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.get(OTHER_TENANT, REPORTER, created.id),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.get(TENANT, REPORTER, created.id),
    ).resolves.toMatchObject({ id: created.id });

    // A report never changes the reported message, its priority or its evidence.
    expect(prisma.conversation_messages.update).not.toHaveBeenCalled();
    expect(prisma.conversation_messages.updateMany).not.toHaveBeenCalled();
    expect(messageWrites).toEqual([]);
    expect(reports[0].status).toBe('open');
  });
});
