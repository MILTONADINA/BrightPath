// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
// Feature 64 (BPB-LMS-ASSIGNMENT-JOURNEY) graph task D5: each Gherkin scenario walked end to
// end through the journey services. Prisma is mocked; $transaction stages writes and commits
// them to a ledger only when the unit resolves, so a forced rollback leaves nothing behind.
// Rows US-64.1..US-64.4.
import { Prisma } from '@prisma/client';
import { LmsAssignmentPublicationService } from '../assignments/journey/lms-assignment-publication.service';
// DC-1 (stage3 merge a39639c17): attempts, receipts, lateness facts and extensions are feature
// 65's (lms_assignment_attempts and policy versions); the journey reads them and keeps the
// typed lateness review (LmsAssignmentLatenessReviewService).
import { LmsAttemptSubmitService } from '../lms/lms-attempt-submit.service';
import {
  buildFakePrisma,
  seedPublishedAssignment,
} from '../lms/lms-model-fake-prisma.spec-helper';
import { LmsAssignmentLearnerReadService } from '../assignments/journey/lms-assignment-learner-read.service';
import { latestLatenessClassification } from '../assignments/journey/lms-assignment-attempt.helper';
import { LmsAssignmentResultService } from '../assignments/journey/lms-assignment-result.service';
import { LmsAssignmentLatenessReviewService } from '../assignments/journey/lms-assignment-lateness-review.service';
import { LmsAssignmentGraderList } from '../assignments/journey/lms-assignment-grader-list.helper';
import { LmsAssignmentDeliveryRetry } from '../assignments/journey/lms-assignment-delivery-retry.helper';
import {
  deliveryEffectKey,
  dispatchExternalDelivery,
  enqueueExternalDeliveries,
} from '../assignments/journey/lms-assignment-notification.helper';
import { recordResultDeliveryEvent } from '../assignments/journey/lms-assignment-result.helper';
import type {
  JourneyFileState,
  JourneyFileStateQuery,
  LmsJourneyFileStatePort,
} from '../assignments/journey/lms-assignment-file-state.port';
import {
  ASSIGNMENT,
  ATTEMPT,
  INTENT,
  LEARNER,
  ORG,
  PUBLICATION,
  RESULT,
  STUDENT,
  TEACHER,
  TENANT,
  VERSION,
  type JourneyPrismaMock,
  asPrisma,
  codeOf,
  journeyPrismaMock,
  withAssignment,
  withEnrolledLearner,
  withScopedAttempt,
  withStaffAssignment,
} from '../assignments/journey/lms-assignment-journey.spec-helper';

const mockGrant = { held: true };
const mockPolicy: { current: unknown } = { current: null };

jest.mock('./capabilities/lms-assignment-journey.capabilities', () => {
  const actual = jest.requireActual(
    './capabilities/lms-assignment-journey.capabilities',
  );
  return {
    ...actual,
    journeyCapabilitiesForRoles: () =>
      mockGrant.held
        ? new Set(Object.values(actual.LMS_JOURNEY_CAPABILITY))
        : new Set(),
  };
});

// The Gherkin "Given ... the approved review rule / later an approved effective policy" is a
// precondition; production resolves none yet (open question 1, LB-07-VALUES).
jest.mock('../assignments/journey/lms-assignment-lateness.policy', () => {
  const actual = jest.requireActual(
    '../assignments/journey/lms-assignment-lateness.policy',
  );
  return {
    ...actual,
    resolveEffectiveAssessmentPolicy: () => mockPolicy.current,
  };
});

const APPROVED_POLICY = {
  policyVersionId: 'policy-v1',
  effectiveFrom: new Date('2026-01-01T00:00:00Z'),
  allowsReturn: true,
  allowsPublish: true,
};
const SECOND_INTENT = '00000000-0000-4000-8000-0000000000a2';
const THIRD_INTENT = '00000000-0000-4000-8000-0000000000a3';
const FILE = '00000000-0000-4000-8000-0000000000f1';
const DELIVERY = '00000000-0000-4000-8000-0000000000d1';

afterEach(() => {
  mockGrant.held = true;
  mockPolicy.current = null;
});

type Write = { model: string; op: string; data: unknown };
type MockTable = Record<string, Record<string, jest.Mock>>;

/**
 * Transaction semantics over the shared mock: writes made on the tx are staged and reach the
 * ledger only when the unit resolves. `failNext` makes the next unit end with an error after
 * running (a lost commit answer), committing nothing.
 */
function transactional(prisma: JourneyPrismaMock) {
  const committed: Write[] = [];
  const txCalls = new Map<string, number>();
  const control: { failNext: Error | null } = { failNext: null };
  const table = prisma as unknown as MockTable;
  prisma.$transaction.mockImplementation(
    async (fn: (tx: unknown) => unknown) => {
      const staged: Write[] = [];
      const tx: Record<string, Record<string, unknown>> = {};
      for (const [model, methods] of Object.entries(table)) {
        if (model.startsWith('$')) continue;
        tx[model] = { ...methods };
        for (const op of ['create', 'createMany', 'updateMany']) {
          tx[model][op] = (args: { data: unknown }) => {
            staged.push({ model, op, data: args.data });
            txCalls.set(
              `${model}.${op}`,
              (txCalls.get(`${model}.${op}`) ?? 0) + 1,
            );
            return methods[op](args);
          };
        }
      }
      const result = await fn(tx);
      if (control.failNext) {
        const error = control.failNext;
        control.failNext = null;
        throw error;
      }
      committed.push(...staged);
      return result;
    },
  );
  return {
    committed,
    control,
    of: (model: string, op: string) =>
      committed.filter((w) => w.model === model && w.op === op),
    outsideTx: (model: string, op: string) =>
      table[model][op].mock.calls.length - (txCalls.get(`${model}.${op}`) ?? 0),
  };
}

function roster(size: number) {
  return Array.from({ length: size }, (_, i) => {
    const n = (0x100 + i).toString(16).padStart(12, '0');
    return {
      id: `00000000-0000-4000-8000-${n}`,
      profile_id: `00000000-0000-4000-9000-${n}`,
    };
  });
}

function publicationSetup() {
  const prisma = journeyPrismaMock();
  withAssignment(prisma);
  withStaffAssignment(prisma);
  const learners = roster(31);
  prisma.students.findMany.mockResolvedValue(learners);
  prisma.assignment_versions.create.mockResolvedValue({ id: VERSION });
  prisma.assignment_publications.create.mockResolvedValue({ id: PUBLICATION });
  const ledger = transactional(prisma);
  return {
    prisma,
    ledger,
    learners,
    service: new LmsAssignmentPublicationService(asPrisma(prisma)),
  };
}

/** After a commit, the replay lookup finds the stored publication. */
function storedPublication(
  prisma: JourneyPrismaMock,
  ledger: ReturnType<typeof transactional>,
) {
  const stored = ledger.of('assignment_publications', 'create')[0].data as {
    effect_digest: string;
  };
  prisma.assignment_publications.findFirst.mockResolvedValue({
    id: PUBLICATION,
    version_id: VERSION,
    audience_count: 31,
    effect_digest: stored.effect_digest,
    organization_id: ORG,
    assignment_id: ASSIGNMENT,
  });
  prisma.assignment_versions.findFirst.mockResolvedValue({ version_no: 1 });
}

describe('graph lms-assignment-journey acceptance (feature 64 D5)', () => {
  it('graph lms-assignment-journey acceptance BP-BLUEPRINT-0653-AC-001: Publication is atomic and notification failure never changes it', async () => {
    const { prisma, ledger, learners, service } = publicationSetup();
    const dto = { intent_id: INTENT, version: 0 };

    // When the publication transaction is forced to roll back before the durable commit...
    prisma.audit_logs.create.mockRejectedValueOnce(
      new Error('forced rollback before commit'),
    );
    await expect(
      service.publish(TENANT, TEACHER, ASSIGNMENT, dto),
    ).rejects.toThrow('forced rollback');
    // ...no audience-visible publication and no dispatchable per-recipient record exists.
    expect(ledger.committed).toEqual([]);
    expect(ledger.outsideTx('assignment_deliveries', 'createMany')).toBe(0);
    expect(ledger.outsideTx('assignment_publications', 'create')).toBe(0);

    // Then a publish succeeds: one immutable, authoritative unit for the server-derived roster.
    const first = await service.publish(TENANT, TEACHER, ASSIGNMENT, dto);
    expect(first).toEqual({
      replayed: false,
      body: { publicationId: PUBLICATION, version: 1, audienceCount: 31 },
    });
    expect(ledger.of('assignment_publications', 'create')).toHaveLength(1);
    expect(ledger.of('audit_logs', 'create')).toHaveLength(1);
    const members = ledger.of('assignment_audience_members', 'createMany')[0]
      .data as Array<{ student_id: string }>;
    expect(members.map((m) => m.student_id)).toEqual(learners.map((l) => l.id));
    const inApp = ledger.of('assignment_deliveries', 'createMany')[0]
      .data as Array<{
      channel: string;
      idempotency_key: string;
      tenant_id: string;
      organization_id: string;
    }>;
    expect(inApp).toHaveLength(31);
    expect(new Set(inApp.map((d) => d.idempotency_key)).size).toBe(31);
    for (const row of inApp)
      expect(row).toMatchObject({
        channel: 'IN_APP',
        tenant_id: TENANT,
        organization_id: ORG,
      });
    // No external channel is enabled, so nothing is dispatched outside the unit.
    expect(ledger.outsideTx('assignment_deliveries', 'createMany')).toBe(0);

    // Delivery state is shown as recorded, per recipient.
    storedPublication(prisma, ledger);
    prisma.assignment_deliveries.findMany.mockResolvedValue([
      {
        id: 'd-1',
        recipient_principal_id: learners[0].profile_id,
        channel: 'SMS',
        state: 'PENDING',
        updated_at: new Date(),
      },
      {
        id: 'd-2',
        recipient_principal_id: learners[1].profile_id,
        channel: 'SMS',
        state: 'INDETERMINATE',
        updated_at: new Date(),
      },
    ]);
    const page = await service.listDeliveries(
      TENANT,
      TEACHER,
      ASSIGNMENT,
      PUBLICATION,
      { limit: 10 },
    );
    expect(page.data.map((d) => d.state)).toEqual(['PENDING', 'INDETERMINATE']);

    // The retried request does not republish and creates no second effect.
    const again = await service.publish(TENANT, TEACHER, ASSIGNMENT, dto);
    expect(again).toEqual({
      replayed: true,
      body: { publicationId: PUBLICATION, version: 1, audienceCount: 31 },
    });
    expect(ledger.of('assignment_publications', 'create')).toHaveLength(1);
    expect(ledger.of('assignment_deliveries', 'createMany')).toHaveLength(1);
    expect(ledger.outsideTx('assignment_deliveries', 'createMany')).toBe(0);
    // The committed publication is never rewritten.
    expect(prisma.assignment_publications.updateMany).not.toHaveBeenCalled();
    expect(ledger.of('lms_assignments', 'updateMany')).toHaveLength(1);
  });

  it('graph lms-assignment-journey acceptance BP-BLUEPRINT-0653-FRESH019-AC-001: Publication is atomic and notification failure never changes it', async () => {
    const { prisma, ledger, service } = publicationSetup();
    const dto = { intent_id: INTENT, version: 0 };
    await service.publish(TENANT, TEACHER, ASSIGNMENT, dto);
    const ref = {
      tenantId: TENANT,
      organizationId: ORG,
      publicationId: PUBLICATION,
    };
    const key = deliveryEffectKey(PUBLICATION, LEARNER, 'SMS');

    // Post-commit, a sandbox external effect starts PENDING (no live provider is bound).
    prisma.assignment_deliveries.createMany.mockResolvedValue({ count: 1 });
    await enqueueExternalDeliveries(asPrisma(prisma), ref, [LEARNER], ['SMS']);
    const enqueued =
      prisma.assignment_deliveries.createMany.mock.calls.at(-1)![0];
    expect(enqueued).toMatchObject({
      skipDuplicates: true,
      data: [
        expect.objectContaining({ state: 'PENDING', idempotency_key: key }),
      ],
    });

    // The provider is forced into an outage and the response is lost: INDETERMINATE, not success.
    prisma.assignment_deliveries.updateMany.mockResolvedValue({ count: 1 });
    const outage = {
      send: jest
        .fn()
        .mockRejectedValue(new Error('provider outage, response lost')),
    };
    const row = {
      id: DELIVERY,
      recipient_principal_id: LEARNER,
      channel: 'SMS' as const,
      idempotency_key: key,
    };
    expect(
      await dispatchExternalDelivery(asPrisma(prisma), outage, ref, row),
    ).toBe('INDETERMINATE');
    expect(
      prisma.assignment_deliveries.updateMany.mock.calls.at(-1)![0].data.state,
    ).toBe('INDETERMINATE');

    // The request is retried. In the active profile, dispatch is disabled and nothing changes.
    storedPublication(prisma, ledger);
    prisma.assignment_deliveries.findFirst.mockResolvedValue({
      ...row,
      state: 'INDETERMINATE',
    });
    const updatesBefore =
      prisma.assignment_deliveries.updateMany.mock.calls.length;
    const disabled = new LmsAssignmentDeliveryRetry(asPrisma(prisma));
    expect(
      await codeOf(
        disabled.retry(
          TENANT,
          TEACHER,
          {
            assignmentId: ASSIGNMENT,
            publicationId: PUBLICATION,
            deliveryId: DELIVERY,
          },
          { intent_id: SECOND_INTENT },
        ),
      ),
    ).toBe('LMS.ASSIGNMENT.DELIVERY_DISPATCH_DISABLED');
    expect(prisma.assignment_deliveries.updateMany.mock.calls.length).toBe(
      updatesBefore,
    );

    // Sandbox retry under the outage: same row, same effect key, still INDETERMINATE.
    const sandbox = new LmsAssignmentDeliveryRetry(asPrisma(prisma), outage, [
      'SMS',
    ]);
    const retried = await sandbox.retry(
      TENANT,
      TEACHER,
      {
        assignmentId: ASSIGNMENT,
        publicationId: PUBLICATION,
        deliveryId: DELIVERY,
      },
      { intent_id: SECOND_INTENT },
    );
    expect(retried).toEqual({ deliveryId: DELIVERY, state: 'INDETERMINATE' });
    expect(outage.send.mock.calls.map((c) => c[0].idempotencyKey)).toEqual([
      key,
      key,
    ]);

    // A publish retry with the same intent replays; no publication or effect is duplicated.
    const createManyBefore =
      prisma.assignment_deliveries.createMany.mock.calls.length;
    const replay = await service.publish(TENANT, TEACHER, ASSIGNMENT, dto);
    expect(replay.replayed).toBe(true);
    expect(ledger.of('assignment_publications', 'create')).toHaveLength(1);
    expect(prisma.assignment_deliveries.createMany.mock.calls.length).toBe(
      createManyBefore,
    );
    expect(prisma.assignment_deliveries.create).not.toHaveBeenCalled();
    // Notification failure never changed the publication.
    expect(prisma.assignment_publications.updateMany).not.toHaveBeenCalled();
    expect(ledger.of('lms_assignments', 'updateMany')).toHaveLength(1);
  });

  it('graph lms-assignment-journey acceptance BP-BLUEPRINT-0654-AC-001: Transfer or quarantine alone never reads as submitted', async () => {
    const prisma = journeyPrismaMock();
    withAssignment(prisma);
    withEnrolledLearner(prisma);
    const fileState: { current: JourneyFileState } = { current: 'TRANSFERRED' };
    const port: LmsJourneyFileStatePort = {
      statesFor: jest.fn(
        async (q: JourneyFileStateQuery) =>
          new Map<string, JourneyFileState>(
            q.fileIds.map((id) => [id, fileState.current]),
          ),
      ),
    };
    const reads = new LmsAssignmentLearnerReadService(asPrisma(prisma), port);

    // The file is transferred, then quarantined, then USABLE; the learner does not submit.
    for (const state of [
      'TRANSFERRED',
      'QUARANTINED',
      'USABLE',
    ] as JourneyFileState[]) {
      fileState.current = state;
      const mine = await reads.listMine(TENANT, LEARNER, ASSIGNMENT, {});
      expect(mine.data).toEqual([]);
    }

    // A file that has not been accepted cannot be attached, and nothing is written.
    const files = buildFakePrisma();
    seedPublishedAssignment(files.tables, { submission_format: 'file_upload' });
    const fileSubmit = new LmsAttemptSubmitService(
      files.prisma as never,
      { filePurposesEnabled: true } as never,
    );
    const refused = await fileSubmit
      .submit(
        'u-student',
        'asg-1',
        { intent_id: SECOND_INTENT, file_id: FILE } as never,
        'idem-0',
      )
      .then(
        () => undefined,
        (e: unknown) => e as { code?: string },
      );
    // feature-64 FR-005 L67 / API table L167 and BLUEPRINT L526: attaching a non-USABLE file at submit is LMS.ASSIGNMENT.FILE_NOT_USABLE; FILE.NOT_ACCEPTED stays on the upload-object boundary.
    expect(refused).toMatchObject({ code: 'LMS.ASSIGNMENT.FILE_NOT_USABLE' });
    expect(files.tables.lms_assignment_attempts.rows).toHaveLength(0);

    // The learner submits; the commit answer is lost and every row rolls back.
    const { prisma: model, tables } = buildFakePrisma();
    seedPublishedAssignment(tables);
    const submit = new LmsAttemptSubmitService(model as never);
    tables.audit_logs.create.mockRejectedValueOnce(
      new Prisma.PrismaClientUnknownRequestError('connection reset', {
        clientVersion: 'test',
      }),
    );
    await expect(
      submit.submit(
        'u-student',
        'asg-1',
        { intent_id: INTENT, text: 'w' } as never,
        'idem-1',
      ),
    ).rejects.toThrow('connection reset');
    expect(tables.lms_assignment_attempts.rows).toHaveLength(0);
    expect(tables.lms_submission_receipts.rows).toHaveLength(0);

    // Retried with the same intent: one attempt, submitted.
    const committed = await submit.submit(
      'u-student',
      'asg-1',
      { intent_id: INTENT, text: 'w' } as never,
      'idem-1',
    );
    expect(committed.attempt.state).toBe('submitted');
    expect(tables.lms_assignment_attempts.rows).toHaveLength(1);

    // That response is lost too and the request is retried: the same attempt and receipt.
    const replay = await submit.submit(
      'u-student',
      'asg-1',
      { intent_id: INTENT, text: 'w' } as never,
      'idem-1',
    );
    expect(replay.attempt.id).toBe(committed.attempt.id);
    expect(replay.receipt).toEqual(committed.receipt);
    expect(tables.lms_assignment_attempts.rows).toHaveLength(1);

    // File state and submission state stay separate fields.
    prisma.lms_assignment_attempts.findMany.mockResolvedValue([
      { id: ATTEMPT, attempt_no: 1, state: 'submitted' },
    ]);
    prisma.lms_attempt_versions.findFirst.mockResolvedValue({ file_id: FILE });
    fileState.current = 'SCANNING';
    const mine = await reads.listMine(TENANT, LEARNER, ASSIGNMENT, {});
    expect(mine.data[0]).toMatchObject({
      state: 'submitted',
      submitted: true,
      files: [{ fileId: FILE, state: 'SCANNING' }],
    });
  });

  it('graph lms-assignment-journey acceptance BP-BLUEPRINT-0655-AC-001: Result delivery, learner read and corrections stay separate', async () => {
    const prisma = journeyPrismaMock();
    withAssignment(prisma);
    withStaffAssignment(prisma);
    const ledger = transactional(prisma);
    withScopedAttempt(prisma, { maxScore: new Prisma.Decimal(20) }); // DC-1: feature 65 attempt
    mockPolicy.current = APPROVED_POLICY;
    const service = new LmsAssignmentResultService(asPrisma(prisma));

    // The result is published under the approved review rule.
    prisma.assignment_results.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    prisma.assignment_results.create.mockResolvedValueOnce({
      id: RESULT,
      result_version: 1,
      state: 'PUBLISHED',
    });
    const published = await service.record(TENANT, TEACHER, ATTEMPT, {
      intent_id: INTENT,
      score: '15.00',
      action: 'PUBLISH',
      baseResultVersion: 0,
    });
    expect(published.body).toEqual({
      resultId: RESULT,
      resultVersion: 1,
      state: 'PUBLISHED',
    });
    expect(ledger.of('assignment_results', 'create')[0].data).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      result_version: 1,
      state: 'PUBLISHED',
      supersedes_id: null,
    });

    // The provider acknowledges delivery: delivery state moves, no read is inferred.
    const ref = { tenantId: TENANT, organizationId: ORG, resultId: RESULT };
    expect(
      await recordResultDeliveryEvent(asPrisma(prisma), ref, 'DELIVERED'),
    ).toBe('DELIVERED');
    const deliveryUpdate =
      prisma.assignment_results.updateMany.mock.calls[0][0];
    expect(deliveryUpdate.where).toEqual({
      id: RESULT,
      tenant_id: TENANT,
      organization_id: ORG,
    });
    expect(Object.keys(deliveryUpdate.data).sort()).toEqual([
      'delivery_state',
      'delivery_updated_at',
    ]);
    expect(prisma.assignment_result_reads.createMany).not.toHaveBeenCalled();
    expect(prisma.assignment_result_reads.create).not.toHaveBeenCalled();

    // Learner projection: the published result, delivered, and not read.
    withEnrolledLearner(prisma);
    prisma.lms_assignment_attempts.findMany.mockResolvedValue([
      { id: ATTEMPT },
    ]);
    const at = new Date('2026-11-10T10:00:00Z');
    const v1 = {
      id: RESULT,
      result_version: 1,
      score: new Prisma.Decimal(15),
      feedback: null,
      state: 'PUBLISHED',
      supersedes_id: null,
      delivery_state: 'DELIVERED',
      created_at: at,
    };
    prisma.assignment_results.findMany.mockResolvedValue([v1]);
    const learnerView = await service.learnerResults(
      TENANT,
      LEARNER,
      ASSIGNMENT,
    );
    expect(learnerView.data).toEqual([
      expect.objectContaining({
        resultId: RESULT,
        state: 'PUBLISHED',
        deliveryState: 'DELIVERED',
        readAt: null,
      }),
    ]);

    // The learner's own read is its own event and never moves delivery state.
    prisma.assignment_results.findFirst.mockResolvedValueOnce({
      id: RESULT,
      attempt_id: ATTEMPT,
      organization_id: ORG,
    });
    await service.markRead(TENANT, LEARNER, RESULT);
    expect(
      prisma.assignment_result_reads.createMany.mock.calls[0][0].data,
    ).toEqual([
      {
        tenant_id: TENANT,
        organization_id: ORG,
        result_id: RESULT,
        student_id: STUDENT,
      },
    ]);
    expect(prisma.assignment_results.updateMany).toHaveBeenCalledTimes(1);

    // The grader corrects the mark: a new version superseding the first, never an overwrite.
    prisma.assignment_results.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: RESULT, result_version: 1 });
    prisma.assignment_results.create.mockResolvedValueOnce({
      id: 'r2',
      result_version: 2,
      state: 'PUBLISHED',
    });
    const corrected = await service.record(TENANT, TEACHER, ATTEMPT, {
      intent_id: SECOND_INTENT,
      score: '17.50',
      action: 'PUBLISH',
      baseResultVersion: 1,
    });
    expect(corrected.body).toEqual({
      resultId: 'r2',
      resultVersion: 2,
      state: 'PUBLISHED',
    });
    expect(ledger.of('assignment_results', 'create')[1].data).toMatchObject({
      result_version: 2,
      supersedes_id: RESULT,
    });
    expect(ledger.of('assignment_results', 'updateMany')).toEqual([]);
    expect(ledger.of('audit_logs', 'create')).toHaveLength(2);

    // The earlier version remains retrievable as lineage.
    prisma.assignment_results.findMany.mockResolvedValue([
      {
        ...v1,
        id: 'r2',
        result_version: 2,
        score: new Prisma.Decimal('17.5'),
        supersedes_id: RESULT,
        delivery_state: 'PENDING',
      },
      v1,
    ]);
    const lineage = await service.history(TENANT, TEACHER, ATTEMPT, {});
    expect(lineage.data.map((r) => [r.resultVersion, r.supersedesId])).toEqual([
      [2, RESULT],
      [1, null],
    ]);

    // A stale actor (no current staff assignment) learns nothing and changes nothing.
    const files: LmsJourneyFileStatePort = {
      statesFor: jest.fn().mockResolvedValue(new Map()),
    };
    const graderList = new LmsAssignmentGraderList(asPrisma(prisma), files);
    const createsBefore = ledger.of('assignment_results', 'create').length;
    prisma.class_subjects.findFirst.mockResolvedValue(null);
    expect(await codeOf(graderList.list(TENANT, TEACHER, ASSIGNMENT, {}))).toBe(
      'LMS.ASSIGNMENT.NOT_FOUND',
    );
    expect(
      await codeOf(
        service.record(TENANT, TEACHER, ATTEMPT, {
          intent_id: THIRD_INTENT,
          score: '1',
          action: 'RETURN',
          baseResultVersion: 2,
        }),
      ),
    ).toBe('LMS.ASSIGNMENT.NOT_FOUND');

    // An unauthorized actor (assignment current, grant absent) is refused too.
    withStaffAssignment(prisma);
    mockGrant.held = false;
    expect(await codeOf(graderList.list(TENANT, TEACHER, ASSIGNMENT, {}))).toBe(
      'LMS.ASSIGNMENT.NOT_FOUND',
    );
    expect(
      await codeOf(
        service.record(TENANT, TEACHER, ATTEMPT, {
          intent_id: THIRD_INTENT,
          score: '1',
          action: 'RETURN',
          baseResultVersion: 2,
        }),
      ),
    ).toBe('LMS.ASSIGNMENT.CAPABILITY_REQUIRED');
    expect(ledger.of('assignment_results', 'create')).toHaveLength(
      createsBefore,
    );
  });

  it('graph lms-assignment-journey acceptance BP-BLUEPRINT-0656-AC-001: Indeterminate delay routes to review instead of a penalty', async () => {
    const DUE = new Date('2026-11-20T08:00:00Z');
    const extensionDue = new Date('2026-11-20T09:50:00Z');
    const transferStarted = new Date('2026-11-20T09:45:00Z');
    jest.useFakeTimers({
      now: new Date('2026-11-20T10:00:00Z'),
      doNotFake: ['nextTick', 'setImmediate'],
    });
    const { prisma: model, tables } = buildFakePrisma();
    seedPublishedAssignment(tables, { due_instant: DUE });

    // Given an authorized extension for the learner (a feature 65 extension policy version).
    tables.lms_assignment_policy_versions.rows.push({
      ...tables.lms_assignment_policy_versions.rows[0],
      id: 'pol-2',
      version: 2,
      kind: 'extension',
      due_instant: extensionDue,
    });
    tables.lms_assignments.rows[0].policy_version = 2;

    // With no approved policy and a network interruption, the work arrives after the extension.
    const submitted = await new LmsAttemptSubmitService(model as never).submit(
      'u-student',
      'asg-1',
      {
        intent_id: INTENT,
        text: 'my essay',
        client_captured_at: transferStarted.toISOString(),
      } as never,
      'idem-1',
    );
    jest.useRealTimers();
    // Accepted, never rejected; the lateness is a fact bound to the extension version.
    expect(submitted.attempt.state).toBe('submitted');
    const derived = tables.lms_lateness_facts.rows[0];
    expect(derived).toMatchObject({
      tenant_id: 'tenant-1',
      attempt_id: submitted.attempt.id,
      policy_version: 2,
      extension_version: 2,
      is_late: true,
    });
    // No misconduct label or penalty is written anywhere.
    expect(Object.keys(derived).join(' ')).not.toMatch(/penalty|misconduct/i);
    expect(tables.lms_lateness_consequences.rows).toHaveLength(0);

    // The journey's typed review over an open lateness fact (journey mock).
    const prisma = journeyPrismaMock();
    withAssignment(prisma);
    withStaffAssignment(prisma);
    withScopedAttempt(prisma);
    const ledger = transactional(prisma);
    const extensions = new LmsAssignmentLatenessReviewService(asPrisma(prisma));
    const fact = {
      tenant_id: TENANT,
      organization_id: ORG,
      attempt_id: ATTEMPT,
      fact_version: 1,
      receipt_at: new Date('2026-11-20T10:00:00Z'),
      school_local_receipt: '2026-11-20T13:00:00 Africa/Nairobi',
      version_id: VERSION,
      extension_version: 2,
      classification: 'REVIEW_REQUIRED',
      review_state: 'OPEN',
    };

    // A policy-applied outcome is refused while no approved effective policy exists.
    const openFact = {
      id: 'f1',
      review_outcome: null,
      reason_code: null,
      decided_by: null,
      ...fact,
    };
    prisma.assignment_lateness_facts.findFirst.mockResolvedValue(openFact);
    expect(
      await codeOf(
        extensions.review(TENANT, TEACHER, ATTEMPT, {
          intent_id: THIRD_INTENT,
          outcome: 'APPLY_POLICY',
          reasonCode: 'LATE_WORK',
          factVersion: 1,
        }),
      ),
    ).toBe('LMS.ASSIGNMENT.POLICY_REQUIRED');

    // Later a policy exists; an actor without the grant still cannot decide.
    mockPolicy.current = APPROVED_POLICY;
    mockGrant.held = false;
    expect(
      await codeOf(
        extensions.review(TENANT, TEACHER, ATTEMPT, {
          intent_id: THIRD_INTENT,
          outcome: 'ACCEPT',
          reasonCode: 'NETWORK_DELAY',
          factVersion: 1,
        }),
      ),
    ).toBe('LMS.ASSIGNMENT.CAPABILITY_REQUIRED');
    expect(ledger.of('assignment_lateness_facts', 'create')).toHaveLength(0);

    // An authorized actor records a reasoned override: a new fact version keeps the originals.
    mockGrant.held = true;
    const reviewed = {
      ...openFact,
      id: 'f2',
      fact_version: 2,
      review_state: 'REVIEWED',
      review_outcome: 'ACCEPT',
      reason_code: 'NETWORK_DELAY',
      decided_by: TEACHER,
    };
    prisma.assignment_lateness_facts.create.mockResolvedValue(reviewed);
    const override = await extensions.review(TENANT, TEACHER, ATTEMPT, {
      intent_id: THIRD_INTENT,
      outcome: 'ACCEPT',
      reasonCode: 'NETWORK_DELAY',
      factVersion: 1,
    });
    expect(override.body).toEqual({
      factVersion: 2,
      classification: 'REVIEW_REQUIRED',
      reviewState: 'REVIEWED',
      reviewOutcome: 'ACCEPT',
    });
    expect(
      ledger.of('assignment_lateness_facts', 'create')[0].data,
    ).toMatchObject({
      fact_version: 2,
      receipt_at: fact.receipt_at,
      school_local_receipt: fact.school_local_receipt,
      version_id: VERSION,
      extension_version: 2,
      classification: 'REVIEW_REQUIRED',
      review_state: 'REVIEWED',
      review_outcome: 'ACCEPT',
      reason_code: 'NETWORK_DELAY',
      decided_by: TEACHER,
    });

    // A later correction cannot rewrite the recorded decision; facts are append-only.
    prisma.assignment_lateness_facts.findFirst.mockResolvedValue(reviewed);
    expect(
      await codeOf(
        extensions.review(TENANT, TEACHER, ATTEMPT, {
          intent_id: THIRD_INTENT,
          outcome: 'REFER',
          reasonCode: 'CORRECTION',
          factVersion: 1,
        }),
      ),
    ).toBe('LMS.ASSIGNMENT.REVIEW_NOT_OPEN');
    expect(prisma.assignment_lateness_facts.updateMany).not.toHaveBeenCalled();
    expect(ledger.of('assignment_lateness_facts', 'create')).toHaveLength(1);
    expect(prisma.assignment_results.create).not.toHaveBeenCalled();

    // FR-012: the indeterminate delay itself MUST route the new attempt to a typed review. After
    // DC-1 nothing opens a journey review fact for a feature 65 attempt (feature 65 derives
    // is_late only), so the journey reads LATE: a recorded cross-area gap, left failing.
    for (const row of tables.lms_lateness_facts.rows)
      row.organization_id = 'school-x'; // DB trigger stamp
    (model as Record<string, unknown>).assignment_lateness_facts = {
      findFirst: jest.fn().mockResolvedValue(null),
    };
    expect(
      await latestLatenessClassification(
        model as never,
        { tenantId: 'tenant-1', organizationId: 'school-x' },
        submitted.attempt.id,
      ),
    ).toBe('REVIEW_REQUIRED');
  });
});
