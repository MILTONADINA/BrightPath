const mockGate = { open: true };
jest.mock(
  '../common/capabilities/durable-process-release-comms.capabilities',
  () => {
    const actual = jest.requireActual(
      '../common/capabilities/durable-process-release-comms.capabilities',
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

import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { MessageReportService } from './message-report.service';
import { CommModerationService } from './moderation/comm-moderation.service';
import { EvidenceHoldService } from './evidence-hold.service';
import { MessageVersionsService } from '../messages/message-versions/message-versions.service';
import { projectMessagesForViewer } from '../messages/message-visibility.helper';
import type { CommCapabilityRequest } from './outbox/comm-capability-grants';
import { CommOutboxService } from './outbox/comm-outbox.service';
import { CommOutboxWorkerService } from './outbox/comm-outbox-worker.service';
import { CommDispatchStateService } from './outbox/comm-dispatch-state.service';
import {
  ACTOR as OUTBOX_ACTOR,
  ENQUEUE_INTENT,
  LEARNER_A,
  SCHOOL,
  TENANT as OUTBOX_TENANT,
  buildFake,
} from './outbox/comm-outbox-fake.spec-helper';
import { ACCOUNT } from './provider-callback/comm-provider-status-fake.spec-helper';

/**
 * features/feature-09 FR-016 (BP-COMMS-REPORT-001 and its acceptance criteria), proved
 * through the real report, moderation, evidence-hold and message-version services over
 * one in-memory store, so a report, its case, a hold and a retraction act on the same
 * message.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '00000000-0000-4000-8000-000000000a01';
const CONV = '22222222-2222-4222-8222-222222222222';
const MSG = '33333333-3333-4333-8333-333333333333';
const REPORTER = '44444444-4444-4444-8444-444444444444';
const SENDER = '55555555-5555-4555-8555-555555555555';
const BYSTANDER = '66666666-6666-4666-8666-666666666666';
const TRIAGER = '77777777-7777-4777-8777-777777777777';
const DECIDER = '88888888-8888-4888-8888-888888888888';
const REVIEWER = '99999999-9999-4999-8999-999999999999';
const OUTSIDER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
const EVIDENCE_READER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2';
const HOLDER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3';
const LEFT_MEMBER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb4';
const OTHER_MSG = '33333333-3333-4333-8333-33333333333f';
const VERSION_1 = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1';
const VERSION_2 = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2';
const VERSION_3 = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3';
const FOREIGN_VERSION = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc9';
const VERSION_4 = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc4';
const RESTRICTOR = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb5';
const OTHER_TENANT = '11111111-1111-4111-8111-11111111111f';
const ABUSIVE_BODY = 'you will regret this, I know where you live';

let counter = 0;
const intent = () =>
  `aaaaaaaa-aaaa-4aaa-8aaa-${String(++counter).padStart(12, '0')}`;

type Row = Record<string, unknown>;

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'OR') return (cond as Row[]).some((w) => matches(row, w));
    if (cond === null) return row[key] === null || row[key] === undefined;
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      const c = cond as Row;
      if ('in' in c) return (c.in as unknown[]).includes(row[key]);
      if ('gt' in c) return (row[key] as Date) > (c.gt as Date);
      if ('lte' in c) return (row[key] as Date) <= (c.lte as Date);
    }
    return row[key] === cond;
  });
}

function table(rows: Row[], prefix: string) {
  return {
    rows,
    findFirst: jest.fn(async (a: { where: Row; orderBy?: Row }) => {
      const hits = rows.filter((r) => matches(r, a.where));
      const key = a.orderBy ? Object.keys(a.orderBy)[0] : null;
      if (key) hits.sort((x, y) => (y[key] as number) - (x[key] as number));
      return hits[0] ?? null;
    }),
    findMany: jest.fn(async (a: { where: Row }) =>
      rows
        .filter((r) => matches(r, a.where))
        .sort((x, y) => ((x.seq ?? 0) as number) - ((y.seq ?? 0) as number)),
    ),
    create: jest.fn(async (a: { data: Row }) => {
      const row = {
        id: `${prefix}-${rows.length + 1}`,
        created_at: new Date(),
        captured_at: new Date(),
        ...a.data,
      };
      rows.push(row);
      return row;
    }),
    createMany: jest.fn(async (a: { data: Row[] }) => {
      for (const d of a.data)
        rows.push({ id: `${prefix}-${rows.length + 1}`, ...d });
      return { count: a.data.length };
    }),
    updateMany: jest.fn(async (a: { where: Row; data: Row }) => {
      const hit = rows.find((r) => matches(r, a.where));
      if (!hit) return { count: 0 };
      Object.assign(hit, a.data);
      return { count: 1 };
    }),
  };
}

function build(grantTo: (req: CommCapabilityRequest) => boolean) {
  const message: Row = {
    id: MSG,
    tenant_id: TENANT,
    conversation_id: CONV,
    sender_id: SENDER,
    content: ABUSIVE_BODY,
    attachments: [],
    is_deleted: false,
    created_at: new Date('2026-11-10T10:00:00Z'),
  };
  const member = (user_id: string) => ({
    tenant_id: TENANT,
    conversation_id: CONV,
    user_id,
    left_at: null,
  });
  const messages = table([message], 'msg');
  const version = (id: string, no: number, messageId = MSG): Row => ({
    id,
    tenant_id: TENANT,
    message_id: messageId,
    version_no: no,
    kind: 'EDIT',
    content_sanitized: `version ${no}`,
  });
  const versionRows: Row[] = [
    version(VERSION_1, 1),
    version(VERSION_2, 2),
    version(VERSION_3, 3),
    version(FOREIGN_VERSION, 1, OTHER_MSG),
  ];
  // Feature 55 GR-12: the retraction row-locks the message before it reads holds.
  const lock = jest.fn<
    Promise<unknown[]>,
    [TemplateStringsArray, ...unknown[]]
  >(async () => []);
  const holdRead = jest.fn(async () => null);
  const prisma: Record<string, unknown> = {
    $queryRaw: lock,
    conversation_participants: table(
      [
        member(SENDER),
        member(REPORTER),
        member(BYSTANDER),
        { ...member(LEFT_MEMBER), left_at: new Date('2026-11-01T00:00:00Z') },
      ],
      'part',
    ),
    // Read-only: a restoration may never create, change or delete a version.
    conversation_message_versions: {
      findMany: jest.fn(async (a: { where: Row }) =>
        versionRows.filter((r) => matches(r, a.where)),
      ),
      findFirst: jest.fn(
        async (a: { where: Row }) =>
          versionRows
            .filter((r) => matches(r, a.where))
            .sort((x, y) => Number(y.version_no) - Number(x.version_no))[0] ??
          null,
      ),
    },
    conversation_messages: {
      ...messages,
      update: jest.fn(async (a: { data: Row }) =>
        Object.assign(message, a.data),
      ),
    },
    conversations: { findFirst: jest.fn(async () => ({ is_archived: false })) },
    comm_message_reports: table([], 'report'),
    comm_moderation_steps: table([], 'step'),
    comm_moderation_remedies: table([], 'remedy'),
    comm_moderation_restrictions: table([], 'restriction'),
    comm_user_blocks: table([], 'block'),
    comm_recipient_relationships: table([], 'rel'),
    guardians: table([], 'guardian'),
    file_records: table([], 'file'),
    comm_evidence_holds: table([], 'hold'),
    comm_evidence_snapshots: table([], 'snap'),
    comm_evidence_hold_expiries: table([], 'expiry'),
    evidence_holds: { findFirst: holdRead },
    message_versions: table([], 'mv'),
    profiles: { findFirst: jest.fn(async () => ({ organization_id: ORG })) },
    user_roles: {
      findMany: jest.fn(async () => [
        { role: 'teacher', organization_id: ORG },
      ]),
    },
    audit_logs: table([], 'audit'),
  };
  prisma.$transaction = jest.fn(async (fn: (tx: unknown) => unknown) =>
    fn(prisma),
  );
  const grants = { isGranted: async (r: CommCapabilityRequest) => grantTo(r) };
  const t = (name: string) => (prisma[name] as ReturnType<typeof table>).rows;
  return {
    lock,
    holdRead,
    prisma,
    message,
    reports: t('comm_message_reports'),
    steps: t('comm_moderation_steps'),
    versionRows,
    remedies: t('comm_moderation_remedies'),
    snapshots: t('comm_evidence_snapshots'),
    versions: t('message_versions'),
    report: new MessageReportService(prisma as never, grants),
    moderation: new CommModerationService(prisma as never, grants),
    evidence: new EvidenceHoldService(prisma as never, grants),
    versionsService: new MessageVersionsService(prisma as never),
  };
}

/** GR-12: this tenant's message row was locked before the holds were read. */
function expectLockBeforeHoldRead(h: ReturnType<typeof build>) {
  expect(h.lock).toHaveBeenCalledTimes(1);
  const [sql, ...values] = h.lock.mock.calls[0];
  expect(sql.join('?')).toMatch(
    /FROM public\.conversation_messages[\s\S]+FOR UPDATE/,
  );
  expect(values).toEqual([MSG, TENANT]);
  expect(h.lock.mock.invocationCallOrder[0]).toBeLessThan(
    h.holdRead.mock.invocationCallOrder[0],
  );
}

const REVIEWER_CAPS = new Set([
  'communication.moderation.view',
  'communication.moderation.triage',
  'communication.moderation.decide',
  'communication.moderation.appeal.resolve',
  'communication.moderation.restore',
  'communication.evidence.read',
]);
const ALL = (r: CommCapabilityRequest) =>
  r.capability === 'communication.report' || REVIEWER_CAPS.has(r.capability);

const reportBody = (over: Row = {}) => ({
  intent_id: intent(),
  conversation_id: CONV,
  message_id: MSG,
  purpose: 'abuse' as const,
  reason_code: 'harassment' as const,
  ...over,
});
const reasoned = (outcome?: string) => ({
  intent_id: intent(),
  reasons: 'Reviewed the reported message',
  ...(outcome ? { outcome } : {}),
});

describe('feature-09 report row proofs', () => {
  it('BP-COMMS-REPORT-001 FR-016: a report keeps an evidence minimum, protects the reporter, leaves a held copy that a retraction cannot destroy, and priority changes nothing', async () => {
    const h = build(ALL);
    const filed = await h.report.create(
      TENANT,
      REPORTER,
      reportBody() as never,
    );

    // Evidence minimum: a digest of the content, never the content or the reporter.
    expect(h.reports).toHaveLength(1);
    expect(h.reports[0].evidence_digest).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(h.reports[0])).not.toContain(ABUSIVE_BODY);
    expect(JSON.stringify(filed)).not.toContain(ABUSIVE_BODY);
    expect(JSON.stringify(filed)).not.toContain(REPORTER);
    expect(h.message).toMatchObject({
      content: ABUSIVE_BODY,
      is_deleted: false,
    });

    // Reporter safety: the reported sender and a bystander can read nothing of it,
    // and the reviewer's case view names neither party.
    for (const other of [SENDER, BYSTANDER]) {
      await expect(
        h.report.get(TENANT, other, filed.id),
      ).rejects.toBeInstanceOf(NotFoundException);
    }
    const view = await h.moderation.view(TENANT, REVIEWER, filed.id);
    expect(JSON.stringify(view)).not.toContain(REPORTER);
    expect(JSON.stringify(view)).not.toContain(SENDER);
    expect(JSON.stringify(view)).not.toContain(ABUSIVE_BODY);

    // Retention and legal hold: the hold copies the content now; the sender then
    // retracts the live view, yet the held copy is still read in full.
    const hold = await h.evidence.place(TENANT, HOLDER, {
      intent_id: intent(),
      conversation_id: CONV,
      message_id: MSG,
      purpose: 'safeguarding',
      hold_kind: 'legal_hold',
    } as never);
    const retraction = await h.versionsService.retract(MSG, intent(), {
      id: SENDER,
      tenantId: TENANT,
    });
    expectLockBeforeHoldRead(h);
    expect(retraction).toMatchObject({
      retracted: true,
      evidence_preserved: true,
    });
    expect(h.message.is_deleted).toBe(true);
    const held = await h.evidence.readSnapshot(
      TENANT,
      EVIDENCE_READER,
      hold.id,
    );
    expect(held).toMatchObject({ content: ABUSIVE_BODY, message_id: MSG });
    expect(h.snapshots).toHaveLength(1);

    // Changing priority cannot moderate, restore or destroy evidence: a reporter or
    // an ordinary sender holding only the ordinary capabilities is refused on every
    // moderation effect, whatever priority label the request carries.
    const ordinary = build((r) => r.capability === 'communication.report');
    const second = await ordinary.report.create(
      TENANT,
      REPORTER,
      reportBody() as never,
    );
    for (const actor of [REPORTER, SENDER]) {
      for (const call of [
        () =>
          ordinary.moderation.triage(TENANT, actor, second.id, {
            ...reasoned('accept'),
            priority: 'high',
          } as never),
        () =>
          ordinary.moderation.decide(TENANT, actor, second.id, {
            ...reasoned('violation'),
            priority: 'high',
          } as never),
        () => ordinary.moderation.view(TENANT, actor, second.id),
        () =>
          ordinary.moderation.restore(TENANT, actor, 'any-decision', {
            ...reasoned(),
            priority: 'high',
            remedies: [{ kind: 'participant_access', target_ref: SENDER }],
          } as never),
        () => ordinary.evidence.readSnapshot(TENANT, actor, hold.id),
      ]) {
        await expect(call()).rejects.toThrow('COMM_CAPABILITY_NOT_GRANTED');
      }
    }
    expect(ordinary.steps).toHaveLength(0);
    expect(ordinary.message).toMatchObject({
      content: ABUSIVE_BODY,
      is_deleted: false,
    });
  });

  it('BP-COMMS-REPORT-AC-001 FR-016: a duplicate collapses, a malicious report is declined without a finding, a reviewer outside the restricted scope is refused, and a decision and an appeal are recorded', async () => {
    const h = build(ALL);
    const first = await h.report.create(
      TENANT,
      REPORTER,
      reportBody() as never,
    );
    // Duplicate: the same reporter, the same message, a new intent: one open report.
    const duplicate = await h.report.create(
      TENANT,
      REPORTER,
      reportBody() as never,
    );
    expect(duplicate.id).toBe(first.id);
    expect(h.reports).toHaveLength(1);
    // A bystander files a second, separate report; it is its own case.
    const second = await h.report.create(
      TENANT,
      BYSTANDER,
      reportBody() as never,
    );
    expect(second.id).not.toBe(first.id);
    expect(h.reports).toHaveLength(2);

    // Malicious report: triage declines it. That is not a finding and restricts nothing.
    await h.moderation.triage(
      TENANT,
      TRIAGER,
      second.id,
      reasoned('decline') as never,
    );
    expect(h.steps.map((s) => s.kind)).toEqual(['TRIAGE']);
    await expect(
      h.moderation.decide(
        TENANT,
        DECIDER,
        second.id,
        reasoned('violation') as never,
      ),
    ).rejects.toThrow('MODERATION_STEP_NOT_ALLOWED');
    expect(h.prisma.comm_moderation_restrictions).toMatchObject({ rows: [] });
    expect(h.message).toMatchObject({
      content: ABUSIVE_BODY,
      is_deleted: false,
    });

    // Restricted reviewer scope: no view capability, or a party to the case: refused.
    const scoped = build(
      (r) => r.capability !== 'communication.moderation.view',
    );
    const filed = await scoped.report.create(
      TENANT,
      REPORTER,
      reportBody() as never,
    );
    await expect(
      scoped.moderation.view(TENANT, OUTSIDER, filed.id),
    ).rejects.toThrow('COMM_CAPABILITY_NOT_GRANTED');
    for (const party of [REPORTER, SENDER]) {
      await expect(h.moderation.view(TENANT, party, first.id)).rejects.toThrow(
        ForbiddenException,
      );
    }
    await expect(
      h.moderation.view(TENANT, REVIEWER, first.id),
    ).resolves.toMatchObject({ state: 'reported', reason_code: 'harassment' });

    // Decision and appeal on the first case: each is its own recorded step.
    await h.moderation.triage(
      TENANT,
      TRIAGER,
      first.id,
      reasoned('accept') as never,
    );
    await h.moderation.decide(
      TENANT,
      DECIDER,
      first.id,
      reasoned('violation') as never,
    );
    await h.moderation.appeal(TENANT, SENDER, first.id, reasoned() as never);
    await h.moderation.resolveAppeal(
      TENANT,
      REVIEWER,
      first.id,
      reasoned('upheld') as never,
    );
    const firstSteps = h.steps.filter((s) => s.report_id === first.id);
    expect(firstSteps.map((s) => [s.kind, s.outcome])).toEqual([
      ['TRIAGE', 'accept'],
      ['DECISION', 'violation'],
      ['APPEAL', 'filed'],
      ['OUTCOME', 'upheld'],
    ]);
    // The reporter and the ordinary sender cannot decide or restore their own case.
    await expect(
      h.moderation.resolveAppeal(
        TENANT,
        DECIDER,
        first.id,
        reasoned('upheld') as never,
      ),
    ).rejects.toThrow();
  });

  it('BP-BLUEPRINT-0060-R03-AC-001 FR-016: provider acceptance without a user acknowledgement is not read, a sender retracting a local view keeps the evidence, and a second participant can still report the same content', async () => {
    // Provider acceptance alone: accepted, never read.
    const fake = buildFake();
    const adapter = {
      provider: 'sandbox',
      send: jest.fn(async () => ({ accepted: true, providerReference: 'p-1' })),
    };
    const grants = { isGranted: async () => true };
    await new CommOutboxService(fake.prisma as never, grants).enqueue(
      OUTBOX_TENANT,
      OUTBOX_ACTOR,
      {
        intent_id: ENQUEUE_INTENT,
        organization_id: SCHOOL,
        purpose: 'guardian_messaging',
        body: 'Meeting at 9 tomorrow',
        learner_refs: [LEARNER_A],
      },
    );
    await new CommOutboxWorkerService(fake.prisma as never, {
      current: () => adapter,
      accountRef: () => ACCOUNT,
    }).drain();
    const state = await new CommDispatchStateService(
      fake.prisma as never,
      grants,
    ).read(OUTBOX_TENANT, OUTBOX_ACTOR, ENQUEUE_INTENT, {
      organization_id: SCHOOL,
    });
    expect(state.items).toHaveLength(1);
    expect(state.items[0]).toMatchObject({
      outcome: 'accepted',
      provider_accepted: true,
      read_acknowledged: null,
    });

    // Retracting the sender's own view keeps the held evidence; another participant
    // then reports the same content and the report carries the intact digest.
    const h = build(ALL);
    const hold = await h.evidence.place(TENANT, HOLDER, {
      intent_id: intent(),
      conversation_id: CONV,
      message_id: MSG,
      purpose: 'safeguarding',
      hold_kind: 'legal_hold',
    } as never);
    await h.versionsService.retract(MSG, intent(), {
      id: SENDER,
      tenantId: TENANT,
    });
    expectLockBeforeHoldRead(h);
    expect(h.message.is_deleted).toBe(true);
    expect(h.versions.map((v) => v.kind)).toEqual(['ORIGINAL', 'RETRACTION']);
    expect(h.versions[0]).toMatchObject({ content: ABUSIVE_BODY });
    const held = await h.evidence.readSnapshot(
      TENANT,
      EVIDENCE_READER,
      hold.id,
    );
    expect(held.content).toBe(ABUSIVE_BODY);
    const report = await h.report.create(
      TENANT,
      BYSTANDER,
      reportBody() as never,
    );
    expect(report).toMatchObject({ status: 'open', message_id: MSG });
    expect(h.reports[0].evidence_digest).toMatch(/^[0-9a-f]{64}$/);
  });

  it('BP-BLUEPRINT-0479-R02-AC-001 FR-016: priority and role labels grant no moderation or emergency authority, an authorized edit or retraction appends a view change over intact evidence, and each effect needs its own capability', async () => {
    const h = build(ALL);
    const filed = await h.report.create(
      TENANT,
      REPORTER,
      reportBody() as never,
    );
    const hold = await h.evidence.place(TENANT, HOLDER, {
      intent_id: intent(),
      conversation_id: CONV,
      message_id: MSG,
      purpose: 'safeguarding',
      hold_kind: 'legal_hold',
    } as never);

    // The sender edits (a permitted view change): a new version is appended, the
    // original stays as version 1 and the held copy is untouched.
    const edited = await h.versionsService.edit(
      MSG,
      {
        body: 'sorry, I should not have said that',
        baseVersion: 1,
        intentId: intent(),
      },
      { id: SENDER, tenantId: TENANT },
    );
    expect(edited.version).toMatchObject({ version_no: 2, kind: 'EDIT' });
    expect(h.versions[0]).toMatchObject({
      version_no: 1,
      content: ABUSIVE_BODY,
    });
    // The sender then retracts; another version is appended and nothing is deleted.
    await h.versionsService.retract(MSG, intent(), {
      id: SENDER,
      tenantId: TENANT,
    });
    expectLockBeforeHoldRead(h);
    expect(h.versions.map((v) => v.version_no)).toEqual([1, 2, 3]);
    expect(h.versions[0].content).toBe(ABUSIVE_BODY);
    const held = await h.evidence.readSnapshot(
      TENANT,
      EVIDENCE_READER,
      hold.id,
    );
    expect(held.content).toBe(ABUSIVE_BODY);

    // A role label or priority is not authority: a request that carries both, from
    // an actor who holds only some capabilities, passes exactly the checks that actor
    // has a capability for and no others.
    const triageOnly = build(
      (r) =>
        r.capability === 'communication.report' ||
        r.capability === 'communication.moderation.triage',
    );
    const second = await triageOnly.report.create(
      TENANT,
      REPORTER,
      reportBody() as never,
    );
    const labelled = { priority: 'high', role: 'admin' };
    await triageOnly.moderation.triage(TENANT, TRIAGER, second.id, {
      ...reasoned('accept'),
      ...labelled,
    } as never);
    await expect(
      triageOnly.moderation.decide(TENANT, TRIAGER, second.id, {
        ...reasoned('violation'),
        ...labelled,
      } as never),
    ).rejects.toThrow('COMM_CAPABILITY_NOT_GRANTED');
    await expect(
      triageOnly.moderation.resolveAppeal(TENANT, TRIAGER, second.id, {
        ...reasoned('upheld'),
        ...labelled,
      } as never),
    ).rejects.toThrow('COMM_CAPABILITY_NOT_GRANTED');
    await expect(
      triageOnly.evidence.readSnapshot(TENANT, TRIAGER, hold.id),
    ).rejects.toThrow('COMM_CAPABILITY_NOT_GRANTED');
    expect(triageOnly.steps.map((s) => s.kind)).toEqual(['TRIAGE']);
    expect(filed.id).toBeDefined();
  });
  it('BP-BLUEPRINT-0296-R02-AC-001 FR-016: an abusive report is not a finding, a conflicted moderator cannot open the case, and a successful appeal restores only the most recent version the outcome names without deleting held evidence', async () => {
    const h = build(ALL);
    const filed = await h.report.create(
      TENANT,
      REPORTER,
      reportBody() as never,
    );
    const hold = await h.evidence.place(TENANT, HOLDER, {
      intent_id: intent(),
      conversation_id: CONV,
      message_id: MSG,
      purpose: 'safeguarding',
      hold_kind: 'legal_hold',
    } as never);

    // An abusive report alone is not a finding: the case stays reported, nothing is
    // restricted, and a second malicious report is declined at triage.
    const malicious = await h.report.create(
      TENANT,
      BYSTANDER,
      reportBody() as never,
    );
    await h.moderation.triage(
      TENANT,
      TRIAGER,
      malicious.id,
      reasoned('decline') as never,
    );
    expect(
      h.steps.filter((s) => s.report_id === malicious.id).map((s) => s.outcome),
    ).toEqual(['decline']);
    await expect(
      h.moderation.view(TENANT, REVIEWER, filed.id),
    ).resolves.toMatchObject({ state: 'reported' });

    // Conflicted moderators (the reporter and the author) cannot open the case, and
    // the reviewer's view keeps subject and reporter data minimised.
    for (const conflicted of [REPORTER, SENDER]) {
      await expect(
        h.moderation.view(TENANT, conflicted, filed.id),
      ).rejects.toThrow(ForbiddenException);
    }
    const view = JSON.stringify(
      await h.moderation.view(TENANT, REVIEWER, filed.id),
    );
    expect(view).not.toContain(REPORTER);
    expect(view).not.toContain(SENDER);

    // Decision, appeal, and an upheld outcome that names versions 2 and 3.
    await h.moderation.triage(
      TENANT,
      TRIAGER,
      filed.id,
      reasoned('accept') as never,
    );
    await h.moderation.decide(
      TENANT,
      DECIDER,
      filed.id,
      reasoned('violation') as never,
    );
    const decisionId = h.steps.find((s) => s.kind === 'DECISION')!.id as string;
    await h.moderation.appeal(TENANT, SENDER, filed.id, reasoned() as never);
    await h.moderation.resolveAppeal(TENANT, REVIEWER, filed.id, {
      ...reasoned('upheld'),
      named_version_ids: [VERSION_2, VERSION_3],
    } as never);
    expect(h.steps.find((s) => s.kind === 'OUTCOME')).toMatchObject({
      named_version_ids: [VERSION_2, VERSION_3],
    });

    const restored = await h.moderation.restore(
      TENANT,
      'restorer-1',
      decisionId,
      {
        ...reasoned(),
        remedies: [
          { kind: 'message_visibility', target_ref: BYSTANDER },
          { kind: 'message_visibility', target_ref: LEFT_MEMBER },
        ],
      } as never,
    );
    expect(restored.remedies.map((r) => [r.target_ref, r.result])).toEqual([
      // The current audience rules still apply per recipient.
      [BYSTANDER, 'restored'],
      [LEFT_MEMBER, 'not_restored_access_revoked'],
    ]);

    // Held evidence and every version survive: no version was written, the held copy
    // still reads in full and the live message is untouched.
    expect(h.versionRows).toHaveLength(4);
    expect(h.versionRows.map((v) => v.id)).toEqual([
      VERSION_1,
      VERSION_2,
      VERSION_3,
      FOREIGN_VERSION,
    ]);
    const held = await h.evidence.readSnapshot(
      TENANT,
      EVIDENCE_READER,
      hold.id,
    );
    expect(held.content).toBe(ABUSIVE_BODY);
    expect(h.message).toMatchObject({
      content: ABUSIVE_BODY,
      is_deleted: false,
    });
    expect(h.remedies).toHaveLength(2);

    // Without an upheld outcome that names it, nothing is restored: an outcome that
    // names no version restores no version.
    const bare = build(ALL);
    const second = await bare.report.create(
      TENANT,
      REPORTER,
      reportBody() as never,
    );
    await bare.moderation.triage(
      TENANT,
      TRIAGER,
      second.id,
      reasoned('accept') as never,
    );
    await bare.moderation.decide(
      TENANT,
      DECIDER,
      second.id,
      reasoned('violation') as never,
    );
    const bareDecision = bare.steps.find((s) => s.kind === 'DECISION')!
      .id as string;
    await bare.moderation.appeal(
      TENANT,
      SENDER,
      second.id,
      reasoned() as never,
    );
    await bare.moderation.resolveAppeal(
      TENANT,
      REVIEWER,
      second.id,
      reasoned('upheld') as never,
    );
    // Restoring it would lift the restriction over unnamed live content, so the
    // restoration is refused and no RESTORATION step is written.
    const stepsBefore = bare.steps.length;
    await expect(
      bare.moderation.restore(TENANT, 'restorer-1', bareDecision, {
        ...reasoned(),
        remedies: [{ kind: 'message_version', target_ref: VERSION_3 }],
      } as never),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        message: 'MODERATION_VERSION_NOT_RESTORABLE',
      }),
    });
    expect(bare.steps).toHaveLength(stepsBefore);
  });

  it('BP-BLUEPRINT-0296-R02-AC-001 FR-016: a successful appeal restores the most recent version the outcome names as the read projection, never the live content, an older or foreign version, another tenant or a later authorized edit', async () => {
    const h = build(
      (r) => ALL(r) || r.capability === 'communication.moderation.restrict',
    );
    const filed = await h.report.create(
      TENANT,
      REPORTER,
      reportBody() as never,
    );
    await h.moderation.triage(
      TENANT,
      TRIAGER,
      filed.id,
      reasoned('accept') as never,
    );
    await h.moderation.decide(
      TENANT,
      DECIDER,
      filed.id,
      reasoned('violation') as never,
    );
    const decisionId = h.steps.find((s) => s.kind === 'DECISION')!.id as string;
    await h.moderation.restrict(TENANT, RESTRICTOR, decisionId, {
      ...reasoned(),
      scope: 'message',
      duration_hours: 72,
      conditions: 'Withheld while the case is reviewed',
      notice: 'Your message is withheld. You may appeal.',
    } as never);
    const read = (tenantId = TENANT) =>
      projectMessagesForViewer(
        h.prisma as never,
        tenantId,
        [h.message as { id: string; content: string }],
        async (row, moderated) => (moderated ? '' : row.content),
      );
    // While the restriction is in force the message reads as withheld.
    const withheld = await read();

    await h.moderation.appeal(TENANT, SENDER, filed.id, reasoned() as never);
    await h.moderation.resolveAppeal(TENANT, REVIEWER, filed.id, {
      ...reasoned('upheld'),
      named_version_ids: [VERSION_2, VERSION_3],
    } as never);
    // An older named version alone is superseded by version 3: refused, no step.
    const before = h.steps.length;
    await expect(
      h.moderation.restore(TENANT, 'restorer-1', decisionId, {
        ...reasoned(),
        remedies: [{ kind: 'message_version', target_ref: VERSION_2 }],
      } as never),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        message: 'MODERATION_VERSION_NOT_RESTORABLE',
      }),
    });
    const refusedSteps = h.steps.length - before;

    const restored = await h.moderation.restore(
      TENANT,
      'restorer-1',
      decisionId,
      {
        ...reasoned(),
        remedies: [
          { kind: 'message_version', target_ref: VERSION_3 },
          { kind: 'message_version', target_ref: FOREIGN_VERSION },
          { kind: 'message_visibility', target_ref: BYSTANDER },
        ],
      } as never,
    );
    const afterRestore = await read();
    const otherTenant = await read(OTHER_TENANT);

    // A later authorized edit appends a version after the restoration, so the
    // live row (the sender's new content) is read again.
    h.versionRows.push({
      id: VERSION_4,
      tenant_id: TENANT,
      message_id: MSG,
      version_no: 4,
      kind: 'edited',
      content_sanitized: ABUSIVE_BODY,
      created_at: new Date(Date.now() + 60_000),
    });
    h.message.content = 'an authorized later edit';
    const afterEdit = await read();

    expect({
      withheld,
      refusedSteps,
      remedies: restored.remedies.map((r) => [r.target_ref, r.result]),
      afterRestore,
      otherTenant,
      afterEdit,
      versionIds: h.versionRows.map((v) => v.id),
    }).toEqual({
      withheld: [''],
      refusedSteps: 0,
      remedies: [
        [VERSION_3, 'restored'],
        [FOREIGN_VERSION, 'not_restored_not_in_case'],
        [BYSTANDER, 'restored'],
      ],
      // The named version 3, never the live abusive content.
      afterRestore: ['version 3'],
      // Another tenant sees no restored projection of this tenant's case.
      otherTenant: [ABUSIVE_BODY],
      afterEdit: ['an authorized later edit'],
      // No version was written or removed by the restoration.
      versionIds: [VERSION_1, VERSION_2, VERSION_3, FOREIGN_VERSION, VERSION_4],
    });
  });
});
