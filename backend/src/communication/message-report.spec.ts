import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { MessageReportService } from './message-report.service';
import { MessageReportController } from './message-report.controller';
import { reportRequestDigest } from './message-report-rules.helper';

/**
 * features/feature-09 FR-016 (BP-COMMS-REPORT-001, BP-COMMS-REPORT-AC-001). A
 * participant reports one message. A report is recorded open and is not a finding:
 * it never changes the message. The reporter alone reads it, and it carries no
 * content or reporter identity to the reported party.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const CONVERSATION = '22222222-2222-4222-8222-222222222222';
const MESSAGE = '33333333-3333-4333-8333-333333333333';
const REPORTER = '44444444-4444-4444-8444-444444444444';
const SENDER = '55555555-5555-4555-8555-555555555555';
const OUTSIDER = '66666666-6666-4666-8666-666666666666';
const REPORT_INTENT = '7c3d4e5f-6071-4182-9a93-a4b5c6d7e8f9';
const OTHER_INTENT = '9e5f6071-8293-44a5-8bb5-c6d7e8f9012b';
const REPORT_ID = '8d4e5f60-7182-4293-8aa4-b5c6d7e8f90a';

const REPORT_BODY = {
  intent_id: REPORT_INTENT,
  conversation_id: CONVERSATION,
  message_id: MESSAGE,
  purpose: 'abuse' as const,
  reason_code: 'harassment' as const,
};

type Row = Record<string, unknown> & { id: string; reporter_id: string };

function matches(row: Row, where: Record<string, unknown>): boolean {
  return Object.entries(where).every(([key, value]) => row[key] === value);
}

function harness(
  options: {
    participant?: boolean;
    message?: Record<string, unknown> | null;
    reports?: Row[];
  } = {},
) {
  const reports: Row[] = [...(options.reports ?? [])];
  const audit = jest.fn(async () => ({}));
  const reportsTable = {
    findFirst: jest.fn(
      async (args: { where: Record<string, unknown> }) =>
        reports.find((row) => matches(row, args.where)) ?? null,
    ),
    create: jest.fn(async (args: { data: Record<string, unknown> }) => {
      const row: Row = {
        id: REPORT_ID,
        created_at: new Date('2026-11-10T15:50:00Z'),
        ...(args.data as Record<string, unknown>),
        reporter_id: args.data.reporter_id as string,
      };
      reports.push(row);
      return row;
    }),
  };
  const tx = {
    $executeRaw: jest.fn(async () => 1),
    comm_message_reports: reportsTable,
    audit_logs: { create: audit },
  };
  const messageRow =
    options.message === undefined
      ? {
          id: MESSAGE,
          conversation_id: CONVERSATION,
          sender_id: SENDER,
          content: 'a private message body',
          created_at: new Date('2026-11-10T15:00:00Z'),
        }
      : options.message;
  const prisma = {
    $transaction: jest.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)),
    conversation_participants: {
      findFirst: jest.fn(async () =>
        options.participant === false ? null : { id: 'participant-1' },
      ),
    },
    conversation_messages: {
      findFirst: jest.fn(async () => messageRow),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    comm_message_reports: reportsTable,
    audit_logs: { create: audit },
  };
  const service = new MessageReportService(prisma as never, {
    // FR-024: these cases exercise the checks that follow a granted capability.
    isGranted: () => Promise.resolve(true),
  });
  return { service, prisma, reports, reportsTable, audit };
}

describe('BP-COMMS-REPORT-AC-001: a report records evidence minimum and reporter safety', () => {
  it('records an open report with a digest of the content, not the content itself', async () => {
    const { service, reports, audit } = harness();

    const created = await service.create(TENANT, REPORTER, REPORT_BODY);

    expect(created).toMatchObject({
      id: REPORT_ID,
      status: 'open',
      purpose: 'abuse',
      reason_code: 'harassment',
    });
    expect(reports).toHaveLength(1);
    expect(reports[0].evidence_digest).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(reports[0])).not.toContain('a private message body');
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          resource_type: 'comm_message_report',
          user_id: REPORTER,
        }),
      }),
    );
  });

  it('does not change the reported message, its priority or its visibility', async () => {
    const { service, prisma } = harness();

    await service.create(TENANT, REPORTER, REPORT_BODY);

    expect(prisma.conversation_messages.update).not.toHaveBeenCalled();
    expect(prisma.conversation_messages.updateMany).not.toHaveBeenCalled();
  });

  it('is not a finding: the response carries no decision, restriction or reporter identity', async () => {
    const { service } = harness();

    const created = await service.create(TENANT, REPORTER, REPORT_BODY);

    expect(created.status).toBe('open');
    expect(Object.keys(created).sort()).toEqual(
      [
        'conversation_id',
        'created_at',
        'id',
        'message_id',
        'purpose',
        'reason_code',
        'status',
      ].sort(),
    );
  });

  it('collapses a duplicate by the same reporter onto the open report', async () => {
    const existing = {
      id: REPORT_ID,
      tenant_id: TENANT,
      reporter_id: REPORTER,
      message_id: MESSAGE,
      conversation_id: CONVERSATION,
      purpose: 'abuse',
      reason_code: 'harassment',
      status: 'open',
      intent_id: OTHER_INTENT,
      request_digest: 'a'.repeat(64),
      created_at: new Date('2026-11-10T15:40:00Z'),
    };
    const { service, reports, reportsTable } = harness({ reports: [existing] });

    const again = await service.create(TENANT, REPORTER, REPORT_BODY);

    expect(again.id).toBe(REPORT_ID);
    expect(reportsTable.create).not.toHaveBeenCalled();
    expect(reports).toHaveLength(1);
  });

  it('replays the same intent and refuses a reused intent from another reporter', async () => {
    const { service, reports } = harness();
    const first = await service.create(TENANT, REPORTER, REPORT_BODY);
    const replay = await service.create(TENANT, REPORTER, REPORT_BODY);
    expect(replay.id).toBe(first.id);
    expect(reports).toHaveLength(1);

    await expect(service.create(TENANT, OUTSIDER, REPORT_BODY)).rejects.toThrow(
      'MESSAGE_REPORT_INTENT_REUSED',
    );
  });

  it('refuses a report from a non-participant, or about a message outside the conversation, before writing', async () => {
    const notIn = harness({ participant: false });
    await expect(
      notIn.service.create(TENANT, OUTSIDER, REPORT_BODY),
    ).rejects.toThrow(NotFoundException);
    expect(notIn.reportsTable.create).not.toHaveBeenCalled();

    const missing = harness({ message: null });
    await expect(
      missing.service.create(TENANT, REPORTER, REPORT_BODY),
    ).rejects.toThrow('REPORT_MESSAGE_UNAVAILABLE');
    expect(missing.reportsTable.create).not.toHaveBeenCalled();
  });

  it('refuses a report on the caller’s own message', async () => {
    const { service, reportsTable } = harness();

    await expect(service.create(TENANT, SENDER, REPORT_BODY)).rejects.toThrow(
      BadRequestException,
    );
    expect(reportsTable.create).not.toHaveBeenCalled();
  });

  it('keys the request digest to the report content, not to the caller', () => {
    const a = reportRequestDigest({
      conversationId: CONVERSATION,
      messageId: MESSAGE,
      purpose: 'abuse',
      reasonCode: 'harassment',
    });
    const b = reportRequestDigest({
      conversationId: CONVERSATION,
      messageId: MESSAGE,
      purpose: 'safeguarding',
      reasonCode: 'harassment',
    });
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toBe(b);
  });
});

describe('BP-COMMS-REPORT-AC-001: the reporter alone reads a report', () => {
  it('returns the caller’s own report', async () => {
    const { service } = harness({
      reports: [
        {
          id: REPORT_ID,
          tenant_id: TENANT,
          reporter_id: REPORTER,
          conversation_id: CONVERSATION,
          message_id: MESSAGE,
          purpose: 'abuse',
          reason_code: 'harassment',
          status: 'open',
          created_at: new Date('2026-11-10T15:40:00Z'),
        },
      ],
    });

    await expect(
      service.get(TENANT, REPORTER, REPORT_ID),
    ).resolves.toMatchObject({
      id: REPORT_ID,
      status: 'open',
    });
  });

  it('gives another user, including the reported sender, nothing to read', async () => {
    const { service } = harness({
      reports: [
        {
          id: REPORT_ID,
          tenant_id: TENANT,
          reporter_id: REPORTER,
          conversation_id: CONVERSATION,
          message_id: MESSAGE,
          purpose: 'abuse',
          reason_code: 'harassment',
          status: 'open',
          created_at: new Date('2026-11-10T15:40:00Z'),
        },
      ],
    });

    await expect(service.get(TENANT, SENDER, REPORT_ID)).rejects.toThrow(
      'MESSAGE_REPORT_NOT_FOUND',
    );
  });
});

describe('BP-COMMS-REPORT-001: the controller takes the reporter from the session', () => {
  it('ignores a reporter_id smuggled into the body and passes the session subject', async () => {
    const service = { create: jest.fn(async () => ({ id: REPORT_ID })) };
    const controller = new MessageReportController(
      service as never,
      { requestSchoolId: () => Promise.resolve(null) } as never,
    );

    await controller.create(
      { ...REPORT_BODY, reporter_id: OUTSIDER } as never,
      { user: { sub: REPORTER, tenant_id: TENANT } } as never,
    );

    expect(service.create).toHaveBeenCalledWith(
      TENANT,
      REPORTER,
      expect.anything(),
      { schoolId: null, sessionId: null },
    );
  });

  it('fails closed when the session carries no tenant', () => {
    const service = { get: jest.fn() };
    const controller = new MessageReportController(
      service as never,
      { requestSchoolId: () => Promise.resolve(null) } as never,
    );

    expect(() =>
      controller.get(REPORT_ID, { user: { sub: REPORTER } } as never),
    ).toThrow();
    expect(service.get).not.toHaveBeenCalled();
  });

  it('surfaces a conflict for a reused intent as a coded refusal', async () => {
    const { service } = harness();
    await service.create(TENANT, REPORTER, REPORT_BODY);
    await expect(service.create(TENANT, OUTSIDER, REPORT_BODY)).rejects.toThrow(
      ConflictException,
    );
  });
});
