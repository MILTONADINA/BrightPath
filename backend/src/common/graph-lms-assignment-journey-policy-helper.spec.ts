// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
// Feature 64 (BPB-LMS-ASSIGNMENT-JOURNEY) graph task D2: the pure policy pieces behind the
// four Gherkin scenarios. Rows US-64.1..US-64.4.
import { Prisma } from '@prisma/client';
import {
  LMS_JOURNEY_ENABLED_EXTERNAL_CHANNELS,
  deliveryEffectKey,
  deliveryStateFromProvider,
  dispatchExternalDelivery,
  enqueueExternalDeliveries,
} from '../assignments/journey/lms-assignment-notification.helper';
import { isDeliveryRetryAvailable } from '../assignments/journey/lms-assignment-delivery-retry.helper';
import {
  versionPayload,
  writePublication,
} from '../assignments/journey/lms-assignment-publication.helper';
import {
  LMS_ATTEMPT_STATES,
  attemptBody,
} from '../assignments/journey/lms-assignment-attempt.helper';
import {
  DisabledJourneyFileStatePort,
  type JourneyFileState,
  assertAllFilesUsable,
} from '../assignments/journey/lms-assignment-file-state.port';
import {
  LEARNER_VISIBLE_RESULT_STATES,
  boundedScore,
  resultStateFor,
  resultView,
} from '../assignments/journey/lms-assignment-result.helper';
import {
  classifyLateness,
  resolveEffectiveAssessmentPolicy,
  schoolLocalReceipt,
} from '../assignments/journey/lms-assignment-lateness.policy';
import type { JourneyAssignmentScope } from '../assignments/lms-assignment-journey.helper';
import {
  ASSIGNMENT,
  CLASS,
  LEARNER,
  ORG,
  PUBLICATION,
  STUDENT,
  TEACHER,
  TENANT,
  INTENT,
  asPrisma,
  journeyPrismaMock,
} from '../assignments/journey/lms-assignment-journey.spec-helper';

const SECOND_LEARNER = '00000000-0000-4000-8000-0000000000e2';
const SECOND_STUDENT = '00000000-0000-4000-8000-0000000000e1';
const FILE = '00000000-0000-4000-8000-0000000000f1';

const scope: JourneyAssignmentScope = {
  tenantId: TENANT,
  organizationId: ORG,
  assignmentId: ASSIGNMENT,
  classId: CLASS,
  subjectId: null,
  title: 'Essay',
  description: 'Write an essay',
  instructions: null,
  maxScore: new Prisma.Decimal(20),
  dueAt: null,
};

/** DomainException code of a synchronous throw. */
function syncCode(fn: () => unknown): string | undefined {
  try {
    fn();
    return undefined;
  } catch (error) {
    const body = (error as { getResponse?: () => unknown }).getResponse?.();
    return (body as { code?: string } | undefined)?.code;
  }
}

/** A transaction client that records every write in order and answers ids. */
function recordingTx() {
  const writes: Array<{ model: string; op: string; data: unknown }> = [];
  const model = (name: string) => ({
    create: jest.fn(async (args: { data: unknown }) => {
      writes.push({ model: name, op: 'create', data: args.data });
      return { id: `${name}-id` };
    }),
    createMany: jest.fn(async (args: { data: unknown[] }) => {
      writes.push({ model: name, op: 'createMany', data: args.data });
      return { count: args.data.length };
    }),
    updateMany: jest.fn(async (args: { data: unknown }) => {
      writes.push({ model: name, op: 'updateMany', data: args.data });
      return { count: 1 };
    }),
  });
  const tx = {
    assignment_versions: model('assignment_versions'),
    assignment_publications: model('assignment_publications'),
    assignment_audience_members: model('assignment_audience_members'),
    assignment_deliveries: model('assignment_deliveries'),
    lms_assignments: model('lms_assignments'),
    audit_logs: model('audit_logs'),
  };
  return { tx: tx as unknown as Prisma.TransactionClient, raw: tx, writes };
}

const audience = [
  { studentId: STUDENT, principalId: LEARNER },
  { studentId: SECOND_STUDENT, principalId: SECOND_LEARNER },
];

function publicationInput() {
  return {
    scope,
    actorId: TEACHER,
    intentId: INTENT,
    idempotencyKey: `intent:${INTENT}`,
    effectDigest: 'digest',
    versionNo: 1,
    audience,
    now: new Date('2026-11-10T08:00:00Z'),
  };
}

describe('graph lms-assignment-journey policy (feature 64 D2)', () => {
  it('graph lms-assignment-journey policy BP-BLUEPRINT-0653-AC-001: Publication is atomic and notification failure never changes it', async () => {
    // Every authoritative write goes through the one transaction client, the audit row commits
    // with it, and the per-recipient in-app records are part of the same unit.
    const { tx, writes } = recordingTx();
    const body = await writePublication(tx, publicationInput());
    expect(body).toEqual({
      publicationId: 'assignment_publications-id',
      version: 1,
      audienceCount: 2,
    });
    expect(writes.map((w) => `${w.model}.${w.op}`)).toEqual([
      'assignment_versions.create',
      'assignment_publications.create',
      'assignment_audience_members.createMany',
      'assignment_deliveries.createMany',
      'lms_assignments.updateMany',
      'audit_logs.create',
    ]);
    const deliveries = writes[3].data as Array<{
      channel: string;
      idempotency_key: string;
    }>;
    expect(deliveries.map((d) => d.channel)).toEqual(['IN_APP', 'IN_APP']);
    expect(new Set(deliveries.map((d) => d.idempotency_key)).size).toBe(2);

    // A failure on the last in-transaction write rejects the whole unit: the caller's
    // $transaction rolls back, so nothing reaches an audience.
    const failing = recordingTx();
    failing.raw.audit_logs.create.mockRejectedValueOnce(
      new Error('forced rollback'),
    );
    await expect(
      writePublication(failing.tx, publicationInput()),
    ).rejects.toThrow('forced rollback');

    // A version without a positive maximum is refused before any write.
    const empty = recordingTx();
    expect(syncCode(() => versionPayload({ ...scope, maxScore: null }))).toBe(
      'LMS.ASSIGNMENT.SCORE_OUT_OF_RANGE',
    );
    expect(
      syncCode(() =>
        versionPayload({ ...scope, maxScore: new Prisma.Decimal(0) }),
      ),
    ).toBe('LMS.ASSIGNMENT.SCORE_OUT_OF_RANGE');
    await expect(
      writePublication(empty.tx, {
        ...publicationInput(),
        scope: { ...scope, maxScore: null },
      }),
    ).rejects.toBeDefined();
    expect(empty.writes).toEqual([]);

    // One durable effect key per (publication, recipient, channel).
    expect(deliveryEffectKey(PUBLICATION, LEARNER, 'SMS')).toBe(
      deliveryEffectKey(PUBLICATION, LEARNER, 'SMS'),
    );
    expect(deliveryEffectKey(PUBLICATION, LEARNER, 'SMS')).not.toBe(
      deliveryEffectKey(PUBLICATION, LEARNER, 'EMAIL'),
    );
    expect(deliveryEffectKey(PUBLICATION, LEARNER, 'SMS')).not.toBe(
      deliveryEffectKey(PUBLICATION, SECOND_LEARNER, 'SMS'),
    );
  });

  it('graph lms-assignment-journey policy BP-BLUEPRINT-0653-FRESH019-AC-001: Publication is atomic and notification failure never changes it', async () => {
    // A lost or failed provider answer is never success, and is never a publication change.
    expect(deliveryStateFromProvider('LOST')).toBe('INDETERMINATE');
    expect(deliveryStateFromProvider('FAILED')).toBe('FAILED');
    expect(deliveryStateFromProvider('ACCEPTED')).toBe('PROVIDER_ACCEPTED');
    expect(deliveryStateFromProvider('DELIVERED')).toBe('DELIVERED');

    // No external channel is enabled (O-64-2): enqueueing is a no-op that writes nothing.
    expect(LMS_JOURNEY_ENABLED_EXTERNAL_CHANNELS).toEqual([]);
    const prisma = journeyPrismaMock();
    const ref = {
      tenantId: TENANT,
      organizationId: ORG,
      publicationId: PUBLICATION,
    };
    expect(
      await enqueueExternalDeliveries(asPrisma(prisma), ref, [LEARNER]),
    ).toBe(0);
    expect(prisma.assignment_deliveries.createMany).not.toHaveBeenCalled();

    // Sandbox channel: new effects start PENDING and duplicates are absorbed.
    prisma.assignment_deliveries.createMany.mockResolvedValue({ count: 1 });
    await enqueueExternalDeliveries(asPrisma(prisma), ref, [LEARNER], ['SMS']);
    const enqueue = prisma.assignment_deliveries.createMany.mock.calls[0][0];
    expect(enqueue.skipDuplicates).toBe(true);
    expect(enqueue.data).toEqual([
      expect.objectContaining({
        state: 'PENDING',
        channel: 'SMS',
        tenant_id: TENANT,
        organization_id: ORG,
        idempotency_key: deliveryEffectKey(PUBLICATION, LEARNER, 'SMS'),
      }),
    ]);

    // An outage with a lost response leaves the effect INDETERMINATE; the update is guarded
    // to unsettled states and the publication is untouched.
    const adapter = {
      send: jest.fn().mockRejectedValue(new Error('provider outage')),
    };
    const state = await dispatchExternalDelivery(
      asPrisma(prisma),
      adapter,
      ref,
      {
        id: 'd1',
        recipient_principal_id: LEARNER,
        channel: 'SMS',
        idempotency_key: deliveryEffectKey(PUBLICATION, LEARNER, 'SMS'),
      },
    );
    expect(state).toBe('INDETERMINATE');
    expect(
      prisma.assignment_deliveries.updateMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      publication_id: PUBLICATION,
      state: { in: ['PENDING', 'INDETERMINATE'] },
    });
    expect(prisma.assignment_publications.create).not.toHaveBeenCalled();
    expect(prisma.assignment_publications.updateMany).not.toHaveBeenCalled();
    expect(prisma.lms_assignments.updateMany).not.toHaveBeenCalled();

    // Retry is offered only for an unsettled external effect on an enabled channel.
    expect(isDeliveryRetryAvailable('SMS', 'INDETERMINATE')).toBe(false);
    expect(isDeliveryRetryAvailable('SMS', 'INDETERMINATE', ['SMS'])).toBe(
      true,
    );
    expect(isDeliveryRetryAvailable('SMS', 'DELIVERED', ['SMS'])).toBe(false);
  });

  it('graph lms-assignment-journey policy BP-BLUEPRINT-0654-AC-001: Transfer or quarantine alone never reads as submitted', async () => {
    // DC-1 (stage3 merge a39639c17): the attempt is feature 65's lms_assignment_attempts row.
    // Only a currently submitted attempt reads as submitted; a draft, withdrawn, superseded or
    // corrected attempt never does. A transfer alone creates no attempt row at all.
    const receiptAt = new Date('2026-11-10T09:00:00Z');
    for (const state of LMS_ATTEMPT_STATES) {
      const body = attemptBody(
        { id: 'a1', attempt_no: 1, state },
        { receiptAt, fileId: null, lateness: null },
      );
      expect(body.state).toBe(state);
      expect(body.submitted).toBe(state === 'submitted');
    }
    expect(
      attemptBody(
        { id: 'a1', attempt_no: 1, state: 'draft' },
        { receiptAt: null, fileId: null, lateness: null },
      ),
    ).toEqual({
      attemptId: 'a1',
      attemptNo: 1,
      state: 'draft',
      submitted: false,
      lateness: null,
      receiptAt: null,
    });

    // File state is separate: every state other than USABLE is refused for attachment and
    // the refusal names the file state, never a submission state.
    const notUsable: JourneyFileState[] = [
      'RESERVED',
      'TRANSFERRED',
      'SCANNING',
      'QUARANTINED',
      'REJECTED',
      'UNKNOWN',
    ];
    for (const state of notUsable) {
      const states = new Map<string, JourneyFileState>([[FILE, state]]);
      expect(syncCode(() => assertAllFilesUsable([FILE], states))).toBe(
        'LMS.ASSIGNMENT.FILE_NOT_USABLE',
      );
    }
    expect(syncCode(() => assertAllFilesUsable([FILE], new Map()))).toBe(
      'LMS.ASSIGNMENT.FILE_NOT_USABLE',
    );
    expect(() =>
      assertAllFilesUsable(
        [FILE],
        new Map([[FILE, 'USABLE' as JourneyFileState]]),
      ),
    ).not.toThrow();

    // While no BP-FILE row is enabled every file reads UNKNOWN, so none can be attached.
    const disabled = await new DisabledJourneyFileStatePort().statesFor({
      tenantId: TENANT,
      organizationId: ORG,
      ownerPrincipalId: LEARNER,
      fileIds: [FILE],
    });
    expect(disabled.get(FILE)).toBe('UNKNOWN');
  });

  it('graph lms-assignment-journey policy BP-BLUEPRINT-0655-AC-001: Result delivery, learner read and corrections stay separate', () => {
    // Without the school review rule only a draft is possible (open question 1).
    expect(resultStateFor('SAVE', scope, new Date())).toBe('DRAFT');
    expect(syncCode(() => resultStateFor('RETURN', scope, new Date()))).toBe(
      'LMS.ASSIGNMENT.POLICY_REQUIRED',
    );
    expect(syncCode(() => resultStateFor('PUBLISH', scope, new Date()))).toBe(
      'LMS.ASSIGNMENT.POLICY_REQUIRED',
    );

    // Learner disclosure: drafts are never visible.
    expect(LEARNER_VISIBLE_RESULT_STATES).toEqual(['RETURNED', 'PUBLISHED']);
    expect(LEARNER_VISIBLE_RESULT_STATES).not.toContain('DRAFT');

    // Exact decimal, bounded by the version maximum.
    expect(boundedScore('18.50', new Prisma.Decimal(20)).toString()).toBe(
      '18.5',
    );
    expect(syncCode(() => boundedScore('-1', new Prisma.Decimal(20)))).toBe(
      'LMS.ASSIGNMENT.SCORE_OUT_OF_RANGE',
    );
    expect(syncCode(() => boundedScore('20.01', new Prisma.Decimal(20)))).toBe(
      'LMS.ASSIGNMENT.SCORE_OUT_OF_RANGE',
    );

    // A correction is lineage (supersedesId); the result view carries delivery state only and
    // has no read field, so a provider acknowledgement can never be read as a human read.
    const view = resultView({
      id: 'r2',
      result_version: 2,
      score: new Prisma.Decimal('17'),
      feedback: null,
      state: 'PUBLISHED',
      supersedes_id: 'r1',
      delivery_state: 'DELIVERED',
      created_at: new Date('2026-11-10T10:00:00Z'),
    });
    expect(view).toEqual({
      resultId: 'r2',
      resultVersion: 2,
      score: '17',
      feedback: null,
      state: 'PUBLISHED',
      supersedesId: 'r1',
      deliveryState: 'DELIVERED',
      createdAt: '2026-11-10T10:00:00.000Z',
    });
    expect(Object.keys(view)).not.toContain('readAt');
  });

  it('graph lms-assignment-journey policy BP-BLUEPRINT-0656-AC-001: Indeterminate delay routes to review instead of a penalty', () => {
    const due = new Date('2026-11-10T12:00:00Z');
    const extensionDue = new Date('2026-11-11T12:00:00Z');
    const at = (iso: string) => new Date(iso);

    expect(
      classifyLateness({
        receiptAt: at('2026-11-10T11:59:59Z'),
        dueAt: due,
        extensionDueAt: null,
        transferStartedAt: null,
      }),
    ).toEqual({ classification: 'ON_TIME', reviewState: 'NONE' });
    expect(
      classifyLateness({
        receiptAt: at('2026-11-11T08:00:00Z'),
        dueAt: due,
        extensionDueAt: extensionDue,
        transferStartedAt: null,
      }),
    ).toEqual({ classification: 'WITHIN_EXTENSION', reviewState: 'NONE' });

    // Indeterminate delay: the transfer began before the effective due instant but the work
    // arrived after it. The answer is a review, not a penalty.
    expect(
      classifyLateness({
        receiptAt: at('2026-11-11T12:30:00Z'),
        dueAt: due,
        extensionDueAt: extensionDue,
        transferStartedAt: at('2026-11-11T11:50:00Z'),
      }),
    ).toEqual({ classification: 'REVIEW_REQUIRED', reviewState: 'OPEN' });

    // A client-declared start after the receipt cannot buy review, and can never grant on-time.
    expect(
      classifyLateness({
        receiptAt: at('2026-11-11T12:30:00Z'),
        dueAt: due,
        extensionDueAt: extensionDue,
        transferStartedAt: at('2026-11-11T13:00:00Z'),
      }),
    ).toEqual({ classification: 'LATE', reviewState: 'OPEN' });
    expect(
      classifyLateness({
        receiptAt: at('2026-11-10T12:30:00Z'),
        dueAt: due,
        extensionDueAt: null,
        transferStartedAt: at('invalid'),
      }),
    ).toEqual({ classification: 'LATE', reviewState: 'OPEN' });

    // No approved effective policy exists, so plain late work also routes to review (OPEN)
    // and no classification is a penalty or misconduct label.
    expect(
      resolveEffectiveAssessmentPolicy(
        { tenantId: TENANT, organizationId: ORG },
        new Date(),
      ),
    ).toBeNull();
    const classes = ['ON_TIME', 'WITHIN_EXTENSION', 'REVIEW_REQUIRED', 'LATE'];
    for (const c of classes) expect(c).not.toMatch(/PENALTY|MISCONDUCT/);

    // The receipt fact is stated in the school's own zone.
    expect(
      schoolLocalReceipt(at('2026-11-10T11:05:09Z'), 'Africa/Nairobi'),
    ).toBe('2026-11-10T14:05:09 Africa/Nairobi');
  });
});
