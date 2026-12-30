import { GdprDataService } from '../gdpr/gdpr-data.service';
import { MessagesSendService } from '../messages/messages-send.service';
import { NotificationDeliveryService } from './notification-delivery.service';
import { NotificationRecordsService } from './notification-records.service';

jest.mock('../gdpr/gdpr-subject-organization.guard', () => ({
  assertGdprSubjectOrganizationAuthority: jest.fn(),
}));

/**
 * features/feature-09-communication-moderation.md, "FR-006 every reader of a
 * restricted message 2026-12-23": the stored new-message notification gives no
 * preview of a restricted message to the notification list or either export.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SENDER = '22222222-2222-4222-8222-222222222222';
const READER = '33333333-3333-4333-8333-333333333333';
const ADMIN = '44444444-4444-4444-8444-444444444444';
const CONV = '55555555-5555-4555-8555-555555555555';
const OTHER_CONV = '66666666-6666-4666-8666-666666666666';

const SHORT = 'short secret';
const LONG = `long secret ${'x'.repeat(60)}`;
const PREVIEW_OF_LONG = `${LONG.slice(0, 50)}...`;
const PLAIN = 'see you on Monday';

type Row = Record<string, unknown> & { id: string };

interface Restriction {
  tenant_id: string;
  scope: string;
  message_id: string;
  conversation_id: string;
  report_id: string;
  step_id: string;
  starts_at: Date;
  expires_at: Date;
}

interface In {
  in: string[];
}

interface RestrictionWhere {
  tenant_id: string;
  scope: string;
  message_id?: In;
  conversation_id?: In;
  starts_at: { lte: Date };
  expires_at: { gt: Date };
}

interface NotificationFind {
  where: { recipient_id: string; tenant_id: string };
  orderBy: unknown;
  take: number;
  cursor?: { id: string };
  skip?: number;
}

const uuid = (prefix: string, n: number) =>
  `${prefix}-0000-4000-8000-${String(n).padStart(12, '0')}`;

function buildPrisma() {
  const messages: Row[] = [];
  const notifications: Row[] = [];
  const restrictions: Restriction[] = [];
  const steps: Row[] = [];
  const none = () => jest.fn().mockResolvedValue([]);
  const prisma = {
    messages,
    notificationRows: notifications,
    restrictions,
    steps,
    $transaction: jest.fn(),
    // The send takes the conversation membership lock (feature-31 FR-029).
    $executeRaw: jest.fn().mockResolvedValue(0),
    // FR-029: the send's uncovered-member statement finds nobody.
    $queryRaw: jest.fn().mockResolvedValue([]),
    conversations: { update: jest.fn().mockResolvedValue({}) },
    conversation_participants: {
      findMany: jest.fn().mockResolvedValue([{ id: 'p-1', user_id: READER }]),
      // FR-029 re-reads the sender's membership and blocks inside the insert.
      findFirst: jest.fn().mockResolvedValue({ id: 'p-0' }),
    },
    comm_user_blocks: { findMany: none() },
    conversation_messages: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = { ...data, id: uuid('aaaaaaaa', messages.length + 1) };
        messages.push(row);
        return row;
      }),
    },
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ full_name: 'Sender' }),
      findFirst: jest.fn().mockResolvedValue({ id: READER }),
    },
    notification_preferences: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    message_opt_ins: { findMany: none() },
    notifications: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const n = notifications.length + 1;
        const row = {
          ...data,
          id: uuid('bbbbbbbb', n),
          created_at: new Date(Date.UTC(2026, 10, 10, 10, 0, n)),
          deleted_at: null,
        };
        notifications.push(row);
        return row;
      }),
      update: jest.fn().mockResolvedValue({}),
      count: jest.fn(async () => notifications.length),
      findMany: jest.fn(async (args: NotificationFind) => {
        const own = notifications.filter(
          (n) =>
            n.recipient_id === args.where.recipient_id &&
            n.tenant_id === args.where.tenant_id,
        );
        // The export pages by id ascending; the list reads newest first.
        const ordered = Array.isArray(args.orderBy) ? own.reverse() : own;
        const from = args.cursor
          ? ordered.findIndex((n) => n.id === args.cursor?.id) +
            (args.skip ?? 0)
          : 0;
        return ordered.slice(from, from + args.take);
      }),
    },
    comm_moderation_restrictions: {
      findMany: jest.fn(
        async ({
          where,
          take,
        }: {
          where: RestrictionWhere;
          take: number;
        }): Promise<Restriction[]> =>
          restrictions
            .filter(
              (r) =>
                r.tenant_id === where.tenant_id &&
                r.scope === where.scope &&
                (!where.message_id ||
                  where.message_id.in.includes(r.message_id)) &&
                (!where.conversation_id ||
                  where.conversation_id.in.includes(r.conversation_id)) &&
                r.starts_at <= where.starts_at.lte &&
                r.expires_at > where.expires_at.gt,
            )
            .slice(0, take),
      ),
    },
    comm_moderation_steps: { findMany: jest.fn(async () => steps) },
    students: { findMany: none() },
    student_enrollments: { findMany: none() },
    grades: { findMany: none() },
    attendance_entries: { findMany: none() },
    student_medical_records: { findMany: none() },
    tenant_settings: { findMany: none() },
    parental_consents: { findMany: none() },
    security_audit_events: {
      findMany: none(),
      create: jest.fn().mockResolvedValue({}),
    },
    clinic_visits: { count: jest.fn().mockResolvedValue(0) },
  };
  prisma.$transaction.mockImplementation(
    async (run: (tx: unknown) => unknown) => run(prisma),
  );
  return prisma;
}

let prisma: ReturnType<typeof buildPrisma>;

beforeEach(() => {
  prisma = buildPrisma();
});

/** The real send path, storing the notification through the real delivery. */
async function send(content: string, conversationId = CONV): Promise<string> {
  const delivery = new NotificationDeliveryService(
    prisma as never,
    {} as never,
    { sendPushNotification: jest.fn() } as never,
    { check: jest.fn().mockResolvedValue({ run: true }) } as never,
  );
  const service = new MessagesSendService(
    prisma as never,
    delivery as never,
    {
      verifyParticipant: jest.fn(),
      toMessageResponse: jest.fn(async (row: Row) => ({ id: row.id })),
    } as never,
    { assertCanSend: jest.fn().mockResolvedValue(new Set()) } as never,
  );
  const fanOut = jest.spyOn(service, 'notifyConversationParticipants');
  const sent = await service.sendMessage(
    { conversationId, content },
    SENDER,
    TENANT,
  );
  await fanOut.mock.results[0].value;
  return sent.id;
}

/** A notification stored before the send path recorded the message id. */
function storeEarlierRow(
  body: string,
  metadata: Record<string, unknown>,
): void {
  const n = prisma.notificationRows.length + 1;
  prisma.notificationRows.push({
    id: uuid('bbbbbbbb', n),
    tenant_id: TENANT,
    recipient_id: READER,
    subject: 'New message from Sender',
    body,
    type: 'info',
    channel: 'in_app',
    status: 'sent',
    metadata,
    created_at: new Date(Date.UTC(2026, 10, 10, 10, 0, 0, n)),
    deleted_at: null,
  });
}

function restrict(
  messageId: string,
  conversationId = CONV,
  window: { from?: number; to?: number } = {},
): void {
  const n = prisma.restrictions.length + 1;
  const report = `report-${n}`;
  const step = `step-${n}`;
  prisma.restrictions.push({
    tenant_id: TENANT,
    scope: 'message',
    message_id: messageId,
    conversation_id: conversationId,
    report_id: report,
    step_id: step,
    starts_at: new Date(Date.now() + (window.from ?? -60_000)),
    expires_at: new Date(Date.now() + (window.to ?? 3_600_000)),
  });
  prisma.steps.push({
    id: step,
    report_id: report,
    seq: 1,
    kind: 'RESTRICTION',
  });
}

function lift(messageId: string): void {
  const found = prisma.restrictions.find((r) => r.message_id === messageId);
  prisma.steps.push({
    id: `restored-${messageId}`,
    report_id: found?.report_id,
    seq: 2,
    kind: 'RESTORATION',
  });
}

/** What each reader gives for the recipient's notifications, oldest first. */
const readers: Array<[string, () => Promise<string[]>]> = [
  [
    'the notification list',
    async () => {
      const page = await new NotificationRecordsService(
        prisma as never,
      ).getUserNotifications(READER, TENANT, { limit: 100 });
      return page.data.map((n) => n.message).reverse();
    },
  ],
  ['the self data export', () => exported()],
  [
    'the staff data export',
    () => exported({ actorId: ADMIN, roles: ['admin'] }),
  ],
];

async function exported(actor?: object): Promise<string[]> {
  const result = await new GdprDataService(
    prisma as never,
    {} as never,
  ).requestDataExport(READER, 'json', TENANT, actor as never);
  const data = result.data as { notifications: Array<{ body: string }> };
  return data.notifications.map((n) => n.body);
}

it('records the message id on the new notification, and the preview', async () => {
  const id = await send(PLAIN);

  expect(prisma.notificationRows[0]).toMatchObject({
    body: PLAIN,
    metadata: { type: 'message', conversationId: CONV, messageId: id },
  });
});

describe.each(readers)('restricted message preview: %s', (_name, read) => {
  it('is empty for a restricted message, short or long, and kept for the rest', async () => {
    const short = await send(SHORT);
    await send(PLAIN);
    const long = await send(LONG);
    expect(prisma.notificationRows.map((n) => n.body)).toEqual([
      SHORT,
      PLAIN,
      PREVIEW_OF_LONG,
    ]);
    restrict(short);
    restrict(long);

    expect(await read()).toEqual(['', PLAIN, '']);
    // Nothing stored is rewritten.
    expect(prisma.notificationRows.map((n) => n.body)).toEqual([
      SHORT,
      PLAIN,
      PREVIEW_OF_LONG,
    ]);
  });

  it('comes back when the restriction is lifted, has expired or has not started', async () => {
    const lifted = await send('lifted text');
    const expired = await send('expired text');
    const later = await send('later text');
    const held = await send(SHORT);
    restrict(lifted);
    restrict(expired, CONV, { from: -7_200_000, to: -3_600_000 });
    restrict(later, CONV, { from: 3_600_000, to: 7_200_000 });
    restrict(held);
    lift(lifted);

    expect(await read()).toEqual([
      'lifted text',
      'expired text',
      'later text',
      '',
    ]);
  });

  it('is empty for an earlier row only in a conversation with a restriction', async () => {
    storeEarlierRow(SHORT, { type: 'message', conversationId: CONV });
    storeEarlierRow(PLAIN, { type: 'message', conversationId: OTHER_CONV });
    storeEarlierRow('unlinked text', { type: 'message' });
    storeEarlierRow('fee due', { type: 'fee', conversationId: CONV });
    restrict(uuid('aaaaaaaa', 900));

    expect(await read()).toEqual(['', PLAIN, '', 'fee due']);
  });

  it('keeps an earlier row once the only restriction is lifted', async () => {
    storeEarlierRow(SHORT, { type: 'message', conversationId: CONV });
    storeEarlierRow(PLAIN, { type: 'message', conversationId: OTHER_CONV });
    restrict(uuid('aaaaaaaa', 900));
    restrict(uuid('aaaaaaaa', 901), OTHER_CONV);
    lift(uuid('aaaaaaaa', 900));

    expect(await read()).toEqual([SHORT, '']);
  });

  it('withholds when the restriction lookup is cut off by its bound', async () => {
    const id = await send(SHORT);
    storeEarlierRow(PLAIN, { type: 'message', conversationId: OTHER_CONV });
    for (let i = 0; i < 1001; i += 1) restrict(id);
    for (let i = 0; i < 1001; i += 1)
      restrict(uuid('aaaaaaaa', 900), OTHER_CONV);
    // Past the bound a lookup cannot decide, so neither preview is shown.

    expect(await read()).toEqual(['', '']);
  });

  it('answers with an error, never the preview, when the lookup fails', async () => {
    await send(SHORT);
    storeEarlierRow(LONG, { type: 'message', conversationId: CONV });
    prisma.comm_moderation_restrictions.findMany.mockRejectedValue(
      new Error('lookup down'),
    );

    await expect(read()).rejects.toThrow('lookup down');
  });
});

describe('restricted message preview: a long history', () => {
  it('decides more than one lookup of messages and conversations', async () => {
    for (let i = 1; i <= 1001; i += 1) {
      storeEarlierRow(`new ${i}`, {
        type: 'message',
        conversationId: CONV,
        messageId: uuid('cccccccc', i),
      });
      storeEarlierRow(`old ${i}`, {
        type: 'message',
        conversationId: uuid('dddddddd', i),
      });
    }
    restrict(uuid('cccccccc', 1001));
    restrict(uuid('aaaaaaaa', 900), uuid('dddddddd', 1001));

    const bodies = await exported();

    expect(bodies).toHaveLength(2002);
    expect(bodies.filter((body) => body === '')).toHaveLength(2);
    expect(bodies.slice(0, 2)).toEqual(['new 1', 'old 1']);
    expect(bodies.slice(-2)).toEqual(['', '']);
  });
});
