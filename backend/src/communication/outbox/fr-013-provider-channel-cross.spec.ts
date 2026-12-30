import { Prisma } from '@prisma/client';
import {
  pinClock,
  restoreClock,
} from '../../common/testing/fixed-clock.spec-helper';
import { CommOutboxService } from './comm-outbox.service';
import { CommOutboxWorkerService } from './comm-outbox-worker.service';
import { CommDispatchStateService } from './comm-dispatch-state.service';
import { CommEmergencyService } from '../emergency/comm-emergency.service';
import { CommunicationProviderAdmissionService } from '../communication-provider-admission.service';
import { africasTalkingIdentity } from '../communication-provider-admission.helper';
import { ProviderDecisionsService } from '../../integrations/provider-decisions.service';
import type { DecisionRow } from '../../integrations/provider-decisions.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  SMS_DISPATCH_OPERATION,
  SMS_PRODUCT_VERSION,
  SMS_PROVIDER,
  SmsProviderGate,
} from '../sms/sms-provider-decision-gate.helper';
import { createSmsDispatchContext } from '../sms/sms-dispatch-governance.helper';
import type { SmsProviderAdapter } from '../sms/sms-provider-adapter';
import { MessagesMarkReadService } from '../../messages/messages-mark-read.service';
import { MessagesConversationsService } from '../../messages/messages-conversations.service';
import {
  ACTOR,
  ENQUEUE_INTENT,
  GUARDIAN_A,
  LEARNER_A,
  LEARNER_B,
  LINK_A,
  LINK_B,
  SCHOOL,
  TENANT,
  buildFake,
  type Fake,
  type FakeOptions,
  type Row,
} from './comm-outbox-fake.spec-helper';
import {
  ACCOUNT,
  callbackService,
  deliver,
  statusBody,
  withProviderStatusTables,
} from '../provider-callback/comm-provider-status-fake.spec-helper';

/**
 * features/feature-09 FR-013 (BP-COMMS-PROVIDER-CHANNEL-001): the provider-channel
 * acceptance scenarios that cross into admission, emergency authority, read
 * acknowledgement, in-app catch-up and the SMS provider gate. Real services; only the
 * database and the provider are doubles.
 */

const grants = { isGranted: async () => true };

function adapter(
  impl: () => Promise<{ accepted: boolean; providerReference?: string }>,
): SmsProviderAdapter & { send: jest.Mock } {
  return { provider: 'sandbox', send: jest.fn(impl) } as never;
}
const okAdapter = () => {
  let n = 0;
  return adapter(async () => ({
    accepted: true,
    providerReference: `prov-${(n += 1)}`,
  }));
};

const worker = (fake: Fake, a: SmsProviderAdapter) =>
  new CommOutboxWorkerService(fake.prisma as never, {
    current: () => a,
    accountRef: () => ACCOUNT,
  });

async function queued(
  options: FakeOptions = {},
  body = 'Meeting at 9 tomorrow',
  learners = [LEARNER_A, LEARNER_B],
): Promise<Fake> {
  const fake = buildFake(options);
  await new CommOutboxService(fake.prisma as never, grants).enqueue(
    TENANT,
    ACTOR,
    {
      intent_id: ENQUEUE_INTENT,
      organization_id: SCHOOL,
      purpose: 'guardian_messaging',
      body,
      learner_refs: learners,
    },
  );
  return fake;
}
const row = (fake: Fake, link: string): Row =>
  fake.outbox.find((r) => r.recipient_relationship_id === link)!;
const readState = (fake: Fake) =>
  new CommDispatchStateService(fake.prisma as never, grants).read(
    TENANT,
    ACTOR,
    ENQUEUE_INTENT,
    { organization_id: SCHOOL },
  );

// --- provider decision fixtures (SMS gate and channel admission) ---------------
const NOW = new Date('2026-11-10T12:00:00Z');
const PAST = new Date('2026-01-01T00:00:00Z');
const LATER = new Date(NOW.getTime() + 365 * 86_400_000);
const evidence = (kind: string, validTo: Date = LATER) => ({
  kind,
  digest: `sha256:${kind}`,
  environment: 'sandbox',
  valid_to: validTo.toISOString(),
  revoked: false,
});
const smsRow = (over: Partial<DecisionRow> = {}): DecisionRow => ({
  id: 'dec-sms',
  tenant_id: TENANT,
  catalogue_operation_id: SMS_DISPATCH_OPERATION,
  provider: SMS_PROVIDER,
  product_version: SMS_PRODUCT_VERSION,
  country: 'KE',
  currency: null,
  account_ref: 'sandbox',
  signing_key_ref: null,
  environment: 'sandbox',
  status: 'SANDBOX_VERIFIED',
  evidence_digest: 'sha256:sms',
  evidence: [evidence('pricing'), evidence('purpose_approval')],
  required_evidence: ['pricing', 'purpose_approval'],
  admitted_purposes: ['route.send'],
  valid_from: PAST,
  valid_to: LATER,
  created_at: PAST,
  ...over,
});
const emailRow = (): DecisionRow =>
  smsRow({
    id: 'dec-email',
    catalogue_operation_id: 'communication.email.dispatch',
    provider: 'email_gateway',
    required_evidence: ['account_contract'],
    evidence: [evidence('account_contract')],
    admitted_purposes: [],
  });
function gateFor(rows: DecisionRow[], country = 'KE') {
  const prisma = {
    integration_provider_decisions: {
      findMany: jest.fn().mockResolvedValue(rows),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ country_code: country }),
    },
  };
  const decisions = new ProviderDecisionsService(
    prisma as unknown as PrismaService,
  );
  return {
    prisma,
    decisions,
    gate: new SmsProviderGate(prisma as unknown as PrismaService, decisions),
  };
}
const sendCtx = createSmsDispatchContext({
  actorId: 'actor-1',
  actorKind: 'route',
  audience: 'send',
});
const emailRequest = {
  catalogue_operation_id: 'communication.email.dispatch',
  provider: 'email_gateway',
  product_version: SMS_PRODUCT_VERSION,
  country: 'KE',
  currency: null,
  account_ref: 'sandbox',
  signing_key_ref: null,
  environment: 'sandbox',
};

describe('feature-09 provider channel cross-surface row proofs', () => {
  beforeEach(() => pinClock(NOW));
  afterEach(restoreClock);

  it('BP-BLUEPRINT-0281-R01-AC-001 FR-013: installed SMS and push with credentials present are neither enabled nor a fallback, and ordinary channel admission grants no emergency override or voice recording', async () => {
    // Installed and credentialed, but no operation decision exists: every channel denies.
    const SCHOOL_ID = SCHOOL;
    const decision = (operation: string) => ({
      id: `dec-${operation}`,
      tenant_id: TENANT,
      organization_id: SCHOOL_ID,
      family: 'MESSAGING',
      operation,
      provider: 'africastalking',
      account_ref: 'brightpath-app',
      environment: 'LIVE',
      country: 'KE',
      currency: null,
      valid_from: PAST,
      valid_to: LATER,
      revoked_at: null,
    });
    const build = (decisions: Row[]) => {
      const prisma = {
        organizations: {
          findFirst: jest.fn(async () => ({ tenants: { country_code: 'KE' } })),
        },
        provider_operation_decisions: {
          findMany: jest.fn(async ({ where }: { where: Row }) =>
            decisions.filter((d) =>
              Object.entries(where).every(([k, v]) => d[k] === v),
            ),
          ),
        },
        audit_logs: { create: jest.fn(async () => ({})) },
      };
      return new CommunicationProviderAdmissionService(prisma as never);
    };
    const ask = (
      service: CommunicationProviderAdmissionService,
      channel: never,
    ) =>
      service.admit({
        tenantId: TENANT,
        organizationId: SCHOOL_ID,
        channel,
        actorId: ACTOR,
        ...africasTalkingIdentity('brightpath-app'),
      });
    const none = build([]);
    for (const channel of ['SMS', 'PUSH', 'EMAIL', 'WHATSAPP'] as const) {
      expect(await ask(none, channel as never)).toMatchObject({
        admitted: false,
      });
    }
    // An SMS decision enables SMS alone: push, email and WhatsApp stay denied, so SMS
    // is never a fallback path for them and push is never enabled by installation.
    const smsOnly = build([decision('SMS')]);
    expect(await ask(smsOnly, 'SMS' as never)).toMatchObject({
      admitted: true,
    });
    for (const channel of ['PUSH', 'EMAIL', 'WHATSAPP'] as const) {
      expect(await ask(smsOnly, channel as never)).toMatchObject({
        admitted: false,
      });
    }
    // No fallback: when the provider refuses the SMS, the row is failed and no other
    // channel or second send happens.
    const fake = await queued();
    const refusing = adapter(async () => ({
      accepted: false,
      providerReference: 'r',
    }));
    await worker(fake, refusing).drain();
    expect(
      fake.outbox.every((r) => r.state === 'failed' && r.channel === 'sms'),
    ).toBe(true);
    expect(refusing.send).toHaveBeenCalledTimes(2);
    expect(fake.outbox).toHaveLength(2);

    // Ordinary channel admission (every ordinary capability, no emergency one) cannot
    // initiate an emergency override or a voice recording.
    const prisma = {
      $transaction: jest.fn(),
      audit_logs: { create: jest.fn() },
    };
    const emergency = new CommEmergencyService(
      prisma as never,
      {
        isGranted: async (req) =>
          !req.capability.startsWith('communication.emergency.'),
      },
      { isAdmitted: async () => true },
    );
    await expect(
      emergency.initiate(TENANT, ACTOR, {
        intent_id: 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001',
        organization_id: SCHOOL,
        authority_ref: 'authority:principal-on-duty',
        purpose_code: 'life_safety',
        override: true,
        voice_recording: true,
      } as never),
    ).rejects.toThrow('COMM_CAPABILITY_NOT_GRANTED');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0287-R01-AC-001 FR-013: provider accepted, push wake and an authenticated read are three different states, and reordered or repeated callbacks cannot skip eligibility or invent an acknowledgement', async () => {
    const fake = await queued();
    withProviderStatusTables(fake);
    await worker(fake, okAdapter()).drain();
    const ref = row(fake, LINK_A).provider_reference as string;
    const service = callbackService(fake);

    // Out of order and repeated: delivered, a late duplicate accepted, delivered again.
    await deliver(
      service,
      statusBody({
        event_ref: 'e-1',
        provider_reference: ref,
        status: 'delivered',
      }),
    );
    await deliver(
      service,
      statusBody({
        event_ref: 'e-2',
        provider_reference: ref,
        status: 'accepted',
      }),
    );
    const repeat = await deliver(
      service,
      statusBody({
        event_ref: 'e-1',
        provider_reference: ref,
        status: 'delivered',
      }),
    );
    expect(repeat.outcome).toBe('replayed');
    const afterCallbacks = await readState(fake);
    const a = afterCallbacks.items.find(
      (i) => i.recipient_relationship_id === LINK_A,
    )!;
    expect(a).toMatchObject({
      outcome: 'delivered',
      provider_accepted: true,
      delivered: true,
      pushed: null,
      read_acknowledged: null,
    });

    // A callback cannot skip eligibility: a still-queued row is recorded, not moved.
    const early = await queued();
    withProviderStatusTables(early);
    row(early, LINK_A).provider_reference = 'prov-early';
    const recorded = await deliver(
      callbackService(early),
      statusBody({ provider_reference: 'prov-early', status: 'delivered' }),
    );
    expect(recorded.outcome).toBe('recorded');
    expect(row(early, LINK_A).state).toBe('queued');

    // The authenticated read is its own act by the recipient, never from the provider:
    // it advances only that participant's watermark, to the stored message time.
    const READER = '99999999-9999-4999-8999-99999999999a';
    const CONV = '99999999-9999-4999-8999-99999999999b';
    const MSG = '99999999-9999-4999-8999-99999999999c';
    const messageTime = new Date('2026-11-10T10:00:00Z');
    const participants = [
      {
        conversation_id: CONV,
        user_id: READER,
        tenant_id: TENANT,
        left_at: null,
        last_read_at: null as Date | null,
      },
      {
        conversation_id: CONV,
        user_id: 'other-user',
        tenant_id: TENANT,
        left_at: null,
        last_read_at: null as Date | null,
      },
    ];
    const prisma = {
      conversation_participants: {
        findFirst: jest.fn(
          async ({ where }: { where: Row }) =>
            participants.find((p) => p.user_id === where.user_id) ?? null,
        ),
      },
      conversation_messages: {
        findFirst: jest.fn(async () => ({ id: MSG, created_at: messageTime })),
      },
      $executeRaw: jest.fn(async (sql: Prisma.Sql) => {
        const [readAt, , , userId] = sql.values as [Date, Date, string, string];
        const hit = participants.find((p) => p.user_id === userId)!;
        hit.last_read_at =
          hit.last_read_at && hit.last_read_at > readAt
            ? hit.last_read_at
            : readAt;
        return 1;
      }),
    };
    const marker = new MessagesMarkReadService(
      prisma as never,
      new MessagesConversationsService(prisma as never, {} as never),
    );
    expect(await marker.markAsRead(CONV, MSG, READER, TENANT)).toMatchObject({
      success: true,
      readAt: messageTime.toISOString(),
    });
    expect(participants[0].last_read_at).toEqual(messageTime);
    expect(participants[1].last_read_at).toBeNull();
    // A user who is not a participant cannot acknowledge on someone's behalf.
    await expect(
      marker.markAsRead(CONV, MSG, 'stranger', TENANT),
    ).rejects.toThrow('not a participant');
  });

  it('BP-BLUEPRINT-0288-R01-AC-001 FR-013: a response lost after provider acceptance is not resent, authenticated status resolves the same operation, and the authorized in-app catch-up still lists the message', async () => {
    const fake = await queued();
    withProviderStatusTables(fake);
    const acceptances = fake.prisma.communication_provider_acceptances as {
      create: jest.Mock;
    };
    acceptances.create.mockImplementation(async () => {
      throw new Error('connection reset after provider accepted');
    });
    const sandbox = okAdapter();
    const w = worker(fake, sandbox);
    await w.drain();
    await w.drain();
    expect(sandbox.send).toHaveBeenCalledTimes(2);
    const operation = row(fake, LINK_A);
    expect(operation).toMatchObject({
      state: 'indeterminate',
      suppression_reason: 'ACCEPTANCE_NOT_RECORDED',
      provider_account_ref: ACCOUNT,
    });
    const id = operation.id;
    const result = await deliver(
      callbackService(fake),
      statusBody({
        provider_reference: operation.provider_reference as string,
        status: 'accepted',
      }),
    );
    expect(result.outcome).toBe('applied');
    expect(row(fake, LINK_A)).toMatchObject({ id, state: 'accepted' });
    expect(sandbox.send).toHaveBeenCalledTimes(2);

    // In-app catch-up: a current participant still reads the message, whatever the
    // provider outcome was.
    const USER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
    const CONV = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
    const prisma = {
      conversation_participants: {
        findFirst: jest.fn().mockResolvedValue({ user_id: USER }),
        findMany: jest.fn().mockResolvedValue([{ user_id: 'author' }]),
      },
      comm_user_blocks: { findMany: jest.fn().mockResolvedValue([]) },
      user_roles: { findMany: jest.fn().mockResolvedValue([]) },
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      },
      conversation_messages: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
            conversation_id: CONV,
            sender_id: 'author',
            content: 'Meeting at 9 tomorrow',
            message_type: 'text',
            attachments: [],
            is_edited: false,
            created_at: new Date('2026-11-10T10:00:00Z'),
          },
        ]),
      },
      comm_moderation_restrictions: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      comm_moderation_steps: { findMany: jest.fn().mockResolvedValue([]) },
      // FR-016: no report, so no restored version is projected.
      comm_message_reports: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const catchUp = await new MessagesConversationsService(
      prisma as never,
      { createSignedUrl: jest.fn() } as never,
    ).listMessages({ conversationId: CONV } as never, USER, TENANT);
    expect(catchUp.data).toHaveLength(1);
    expect(catchUp.data[0]).toMatchObject({ content: 'Meeting at 9 tomorrow' });
  });

  it('BP-BLUEPRINT-0289-R01-AC-001 FR-013: a valid SMS account with expired pricing or an unsupported purpose cannot dispatch, email keeps its own admitted contract, and only the official provider path is admitted', async () => {
    // Current pricing and an admitted purpose: dispatch is admitted.
    await expect(
      gateFor([smsRow()]).gate.admit(TENANT, sendCtx, 'sandbox'),
    ).resolves.toBe('dec-sms');
    // Expired pricing: refused as stale, before any provider effect.
    const expired = smsRow({
      evidence: [evidence('pricing', PAST), evidence('purpose_approval')],
    });
    await expect(
      gateFor([expired, emailRow()]).gate.admit(TENANT, sendCtx, 'sandbox'),
    ).rejects.toMatchObject({ code: 'PROVIDER.EVIDENCE.STALE' });
    // Unsupported purpose (broadcast is not admitted): refused.
    const broadcast = createSmsDispatchContext({
      actorId: 'actor-1',
      actorKind: 'route',
      audience: 'broadcast',
    });
    await expect(
      gateFor([smsRow()]).gate.admit(TENANT, broadcast, 'sandbox'),
    ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_ADMITTED' });
    // Email under its own admitted contract stays usable beside the refused SMS.
    const both = gateFor([expired, emailRow()]);
    await expect(
      both.gate.admit(TENANT, sendCtx, 'sandbox'),
    ).rejects.toBeDefined();
    await expect(
      both.decisions.evaluate(TENANT, emailRequest),
    ).resolves.toMatchObject({
      kind: 'allow',
      decision_id: 'dec-email',
    });
    // Only the official integration path: a decision for another provider never admits.
    const unofficial = smsRow({ provider: 'unofficial_scraper' });
    await expect(
      gateFor([unofficial]).gate.admit(TENANT, sendCtx, 'sandbox'),
    ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_ADMITTED' });
  });

  it('BP-BLUEPRINT-0346-R01-AC-001 FR-013: a stored number without directory membership sends nothing, and a changed country, purpose or quiet-hours policy changes dispatch only through the current contract', async () => {
    // A stored, opted-in number but no relationship for the purpose: no audience.
    const bare = buildFake({ links: [] });
    await expect(
      new CommOutboxService(bare.prisma as never, grants).enqueue(
        TENANT,
        ACTOR,
        {
          intent_id: ENQUEUE_INTENT,
          organization_id: SCHOOL,
          purpose: 'guardian_messaging',
          body: 'Meeting at 9 tomorrow',
          learner_refs: [LEARNER_A],
        },
      ),
    ).rejects.toMatchObject({
      response: { message: 'COMM_OUTBOX_NO_RECIPIENTS' },
    });
    expect(bare.guardians.find((g) => g.id === GUARDIAN_A)?.phone_primary).toBe(
      '+255700000001',
    );
    expect(bare.outbox).toHaveLength(0);

    // The provider purpose changes before dispatch: the row is suppressed, not sent.
    const purpose = await queued();
    purpose.links.find((l) => l.id === LINK_A)!.purpose = 'payer_notices';
    const purposeAdapter = okAdapter();
    await worker(purpose, purposeAdapter).drain();
    expect(row(purpose, LINK_A).suppression_reason).toBe(
      'RELATIONSHIP_NOT_CURRENT',
    );
    expect(row(purpose, LINK_B).state).toBe('accepted');

    // Quiet-hours eligibility changes before dispatch: deferred, not sent.
    const now = new Date();
    const minute = now.getUTCHours() * 60 + now.getUTCMinutes();
    const quiet = await queued();
    quiet.quietHours.length = 0;
    quiet.quietHours.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      channel: 'sms',
      version: 2,
      window_kind: 'daily',
      start_minute: minute,
      end_minute: (minute + 2) % 1440,
      timezone: 'UTC',
      effective_from: new Date('2000-01-01T00:00:00.000Z'),
      effective_to: null,
    });
    const quietAdapter = okAdapter();
    expect(await worker(quiet, quietAdapter).drain()).toMatchObject({
      deferred: 2,
    });
    expect(quietAdapter.send).not.toHaveBeenCalled();

    // The country changes: the SMS gate reads the tenant country each time and the
    // decision bound to the old country no longer admits.
    const { gate, prisma } = gateFor([smsRow()], 'KE');
    await expect(gate.admit(TENANT, sendCtx, 'sandbox')).resolves.toBe(
      'dec-sms',
    );
    prisma.tenants.findUnique.mockResolvedValue({ country_code: 'TZ' });
    await expect(gate.admit(TENANT, sendCtx, 'sandbox')).rejects.toMatchObject({
      code: 'PROVIDER.OPERATION.NOT_ADMITTED',
    });
  });

  it('BP-BLUEPRINT-0452-R02-AC-001 FR-013: a health or debt message is refused as an SMS preview with category names only, a minimum-content template is queued, and an SMS timeout never triggers a blind resend', async () => {
    const fake = buildFake();
    const service = new CommOutboxService(fake.prisma as never, grants);
    const send = (body: string, intent: string) =>
      service.enqueue(TENANT, ACTOR, {
        intent_id: intent,
        organization_id: SCHOOL,
        purpose: 'guardian_messaging',
        body,
        learner_refs: [LEARNER_A],
      });
    const refusal = await send(
      'Ama has a medical condition and the fees are overdue',
      'aaaaaaaa-aaaa-4aaa-8aaa-000000000010',
    ).catch(
      (err: unknown) =>
        err as { getResponse(): { categories: string[]; message: string } },
    );
    const response = (
      refusal as { getResponse(): { categories: string[]; message: string } }
    ).getResponse();
    expect(response.categories).toEqual(
      expect.arrayContaining(['health', 'debt']),
    );
    expect(JSON.stringify(response)).not.toMatch(/medical|overdue|Ama/);
    expect(fake.outbox).toHaveLength(0);

    // The minimum-content template carries no sensitive field and is queued.
    await send('Please contact the school office', ENQUEUE_INTENT);
    expect(fake.outbox).toHaveLength(1);
    expect(fake.outbox[0].body).toBe('Please contact the school office');

    // The SMS times out: the operation stays indeterminate, never resent on retry.
    const slow = adapter(async () => {
      throw new Error('ETIMEDOUT');
    });
    const w = worker(fake, slow);
    await w.drain();
    await w.drain();
    expect(slow.send).toHaveBeenCalledTimes(1);
    expect(row(fake, LINK_A)).toMatchObject({
      state: 'indeterminate',
      suppression_reason: 'PROVIDER_OUTCOME_UNKNOWN',
    });
  });
  it('BP-BLUEPRINT-0285-R03-AC-001 FR-013: a partially materialized audience keeps the estimate, the exclusions and the committed recipients apart, and a replayed dispatch resumes the same operations without trusting a CSV count', async () => {
    const LEARNER_C = 'c1c1c1c1-c1c1-41c1-81c1-c1c1c1c1c1c1';
    const student = (id: string): Row => ({
      id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      deleted_at: null,
    });
    const fake = buildFake({
      students: [student(LEARNER_A), student(LEARNER_B), student(LEARNER_C)],
    });
    const service = new CommOutboxService(fake.prisma as never, grants);
    const request = {
      intent_id: ENQUEUE_INTENT,
      organization_id: SCHOOL,
      purpose: 'guardian_messaging' as const,
      body: 'Meeting at 9 tomorrow',
      learner_refs: [LEARNER_A, LEARNER_B, LEARNER_C],
    };
    // A CSV total is not an input: the figures come from the store. The total
    // is a distinctive sentinel that cannot occur by chance in a generated id,
    // a count or a timestamp, so the whole-response check stays exact.
    const CSV_TOTAL = 987654321;
    const first = await service.enqueue(TENANT, ACTOR, {
      ...request,
      csv_count: CSV_TOTAL,
    } as never);
    expect(first.audience).toEqual({
      estimated: 3,
      committed: 2,
      excluded: 1,
      status: 'PARTIAL',
    });
    expect(first.queued).toBe(2);
    // The caller's CSV total reaches no figure of the response: every number
    // in it is the server's own, read from the store.
    expect([
      first.audience.estimated,
      first.audience.committed,
      first.audience.excluded,
      first.queued,
      first.reserved_segments,
      ...first.items.map((item) => item.reserved_segments),
    ]).not.toContain(CSV_TOTAL);
    // And it reaches no field of the response at all.
    expect(JSON.stringify(first)).not.toContain(String(CSV_TOTAL));
    // The excluded learner is not a recipient: its id reaches no field of the
    // response, and the committed recipients are exactly the two linked ones.
    expect(JSON.stringify(first)).not.toContain(LEARNER_C);
    expect(first.items.map((item) => item.recipient_relationship_id)).toEqual([
      LINK_A,
      LINK_B,
    ]);

    // A complete batch is reported complete only when nothing was excluded.
    const whole = await service.enqueue(TENANT, ACTOR, {
      ...request,
      intent_id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      learner_refs: [LEARNER_A, LEARNER_B],
    });
    expect(whole.audience).toMatchObject({ excluded: 0, status: 'COMPLETE' });

    // Dispatch is replayed: the same intent returns the same operations and the same
    // figures, and the worker sends each recipient and channel once.
    const replay = await service.enqueue(TENANT, ACTOR, request);
    expect(replay.replayed).toBe(true);
    expect(replay.audience).toEqual(first.audience);
    expect(replay.items.map((i) => i.id)).toEqual(first.items.map((i) => i.id));
    expect(
      fake.outbox.filter((r) => r.batch_intent_id === ENQUEUE_INTENT),
    ).toHaveLength(2);
    const sandbox = okAdapter();
    const w = worker(fake, sandbox);
    await w.drain();
    await w.drain();
    expect(sandbox.send).toHaveBeenCalledTimes(4);
    const ids = fake.outbox
      .filter((r) => r.batch_intent_id === ENQUEUE_INTENT)
      .map((r) => r.id);
    expect(ids).toEqual(first.items.map((i) => i.id));
  });
});
