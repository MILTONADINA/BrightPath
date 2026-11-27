// Feature 64 requirement BP-BLUEPRINT-0654-001 (learner view, file chain, attempts), proven
// through the real learner read service, file-state helpers and the feature 65 submit service.
import 'reflect-metadata';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { LmsAssignmentLearnerReadService } from './lms-assignment-learner-read.service';
import {
  DisabledJourneyFileStatePort,
  type JourneyFileState,
  type LmsJourneyFileStatePort,
  assertAllFilesUsable,
} from './lms-assignment-file-state.port';
import { attemptBody } from './lms-assignment-attempt.helper';
import {
  LMS_JOURNEY_OPERATION_KEY,
  LmsJourneyAdmissionGuard,
  LmsAssignmentLegacyPathDeniedGuard,
  assertNoLegacyFileUrls,
} from './lms-assignment-journey-admission.guard';
import { LMS_JOURNEY_OPERATION } from './lms-assignment-journey.operations';
import { LmsAssignmentJourneyLearnerController } from './lms-assignment-journey-learner.controller';
import { AssignmentFileUploadsController } from '../assignment-file-uploads.controller';
import { LmsAttemptSubmitService } from '../../lms/lms-attempt-submit.service';
import { LmsAssignmentModelSubmitDto } from '../../lms/dto/lms-assignment-model.dto';
import { LmsAssignmentJourneyPageQueryDto } from '../dto/lms-assignment-journey.dto';
import {
  buildFakePrisma,
  seedPublishedAssignment,
} from '../../lms/lms-model-fake-prisma.spec-helper';
import {
  ASSIGNMENT,
  ATTEMPT,
  LEARNER,
  ORG,
  OTHER_ORG,
  PUBLICATION,
  STUDENT,
  TENANT,
  VERSION,
  asPrisma,
  codeOf,
  journeyPrismaMock,
  withAssignment,
  withEnrolledLearner,
} from './lms-assignment-journey.spec-helper';

const FILE = '00000000-0000-4000-8000-0000000000f1';
const INTENT = '00000000-0000-4000-8000-000000000009';
const errorOf = (p: Promise<unknown>) =>
  p.then(
    () => undefined,
    (e: unknown) => e as { code?: string },
  );

function reader(
  prisma: ReturnType<typeof journeyPrismaMock>,
  port: LmsJourneyFileStatePort = new DisabledJourneyFileStatePort(),
) {
  return new LmsAssignmentLearnerReadService(asPrisma(prisma), port);
}

function codeSync(fn: () => unknown): string | undefined {
  try {
    fn();
    return undefined;
  } catch (error) {
    return (error as { getResponse: () => { code?: string } }).getResponse()
      .code;
  }
}

describe('BP-BLUEPRINT-0654-001 learner assignment view, files and attempts', () => {
  it('BP-BLUEPRINT-0654-001 FR-004: the learner reads the published version snapshot, not the later-edited assignment, and every read is scoped to tenant and leaf', async () => {
    const prisma = journeyPrismaMock();
    withAssignment(prisma);
    prisma.lms_assignments.findFirst.mockResolvedValue({
      ...(await prisma.lms_assignments.findFirst({})),
      title: 'Essay (edited after publish)',
    });
    withEnrolledLearner(prisma, new Date('2026-12-01T10:00:00Z'));
    const view = await reader(prisma).publishedVersion(
      TENANT,
      LEARNER,
      ASSIGNMENT,
    );
    expect(view).toMatchObject({
      assignmentId: ASSIGNMENT,
      publicationId: PUBLICATION,
      versionId: VERSION,
      title: 'Essay',
      maxScore: '20',
      dueAt: '2026-12-01T10:00:00.000Z',
    });
    const scope = { tenant_id: TENANT, organization_id: ORG };
    expect(
      prisma.assignment_publications.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ ...scope, assignment_id: ASSIGNMENT });
    expect(
      prisma.assignment_audience_members.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      ...scope,
      publication_id: PUBLICATION,
      student_id: STUDENT,
    });
    expect(
      prisma.assignment_versions.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ ...scope, id: VERSION, assignment_id: ASSIGNMENT });
  });

  it('BP-BLUEPRINT-0654-001 FR-004: every other assignment answers the same 404 and a non-member reads no version', async () => {
    // not enrolled in the assignment's leaf
    const notEnrolled = journeyPrismaMock();
    withAssignment(notEnrolled, { org: OTHER_ORG });
    expect(
      await codeOf(
        reader(notEnrolled).publishedVersion(TENANT, LEARNER, ASSIGNMENT),
      ),
    ).toBe('LMS.ASSIGNMENT.NOT_FOUND');
    expect(
      notEnrolled.assignment_publications.findFirst,
    ).not.toHaveBeenCalled();
    // enrolled but outside the audience snapshot (joined after publication)
    const outside = journeyPrismaMock();
    withAssignment(outside);
    withEnrolledLearner(outside);
    outside.assignment_audience_members.findFirst.mockResolvedValue(null);
    expect(
      await codeOf(
        reader(outside).publishedVersion(TENANT, LEARNER, ASSIGNMENT),
      ),
    ).toBe('LMS.ASSIGNMENT.NOT_FOUND');
    expect(outside.assignment_versions.findFirst).not.toHaveBeenCalled();
    // unpublished assignment
    const unpublished = journeyPrismaMock();
    withAssignment(unpublished);
    unpublished.students.findFirst.mockResolvedValue({ id: STUDENT });
    expect(
      await codeOf(
        reader(unpublished).publishedVersion(TENANT, LEARNER, ASSIGNMENT),
      ),
    ).toBe('LMS.ASSIGNMENT.NOT_FOUND');
    // an unknown or cross-tenant assignment id
    const foreign = journeyPrismaMock();
    expect(
      await codeOf(
        reader(foreign).publishedVersion(TENANT, LEARNER, ASSIGNMENT),
      ),
    ).toBe('LMS.ASSIGNMENT.NOT_FOUND');
    expect(
      foreign.lms_assignments.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ id: ASSIGNMENT, tenant_id: TENANT });
  });

  it('BP-BLUEPRINT-0654-001 FR-005: only USABLE bytes attach and the refusal names every file state', () => {
    const states = new Map<string, JourneyFileState>([
      [FILE, 'QUARANTINED'],
      ['f2', 'USABLE'],
      ['f3', 'SCANNING'],
    ]);
    let thrown: { code?: string; details?: unknown } | undefined;
    try {
      assertAllFilesUsable([FILE, 'f2', 'f3'], states);
    } catch (error) {
      thrown = (
        error as { getResponse: () => { code?: string; details?: unknown } }
      ).getResponse();
    }
    expect(thrown?.code).toBe('LMS.ASSIGNMENT.FILE_NOT_USABLE');
    expect(JSON.stringify(thrown)).toContain('QUARANTINED');
    expect(JSON.stringify(thrown)).toContain('SCANNING');
    expect(JSON.stringify(thrown)).not.toContain('"f2"');
    expect(() => assertAllFilesUsable(['f2'], states)).not.toThrow();
  });

  it('BP-BLUEPRINT-0654-001 FR-005: a file in any transfer, scan or quarantine state is shown as a file state and the attempt never reads as submitted', async () => {
    const prisma = journeyPrismaMock();
    withAssignment(prisma);
    withEnrolledLearner(prisma);
    prisma.lms_assignment_attempts.findMany.mockResolvedValue([
      { id: ATTEMPT, attempt_no: 1, state: 'draft' },
    ]);
    prisma.lms_attempt_versions.findFirst.mockResolvedValue({ file_id: FILE });
    for (const state of [
      'RESERVED',
      'TRANSFERRED',
      'SCANNING',
      'QUARANTINED',
      'REJECTED',
    ] as JourneyFileState[]) {
      const port: LmsJourneyFileStatePort = {
        statesFor: jest.fn().mockResolvedValue(new Map([[FILE, state]])),
      };
      const page = await reader(prisma, port).listMine(
        TENANT,
        LEARNER,
        ASSIGNMENT,
        {},
      );
      expect(page.data[0]).toMatchObject({
        state: 'draft',
        submitted: false,
        receiptAt: null,
        files: [{ fileId: FILE, state }],
      });
      expect(port.statesFor).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: TENANT,
          organizationId: ORG,
          ownerPrincipalId: LEARNER,
        }),
      );
    }
    expect(prisma.lms_assignment_attempts.create).not.toHaveBeenCalled();
    expect(
      attemptBody(
        { id: ATTEMPT, attempt_no: 1, state: 'submitted' },
        { receiptAt: null, fileId: null, lateness: null },
      ).submitted,
    ).toBe(true);
    expect(
      attemptBody(
        { id: ATTEMPT, attempt_no: 1, state: 'withdrawn' },
        { receiptAt: null, fileId: null, lateness: null },
      ).submitted,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0654-001 FR-005: submitting a file that is not USABLE is refused before any attempt row exists', async () => {
    const { prisma, tables } = buildFakePrisma();
    seedPublishedAssignment(tables, { submission_format: 'file_upload' });
    const service = new LmsAttemptSubmitService(
      prisma as never,
      { filePurposesEnabled: true } as never,
    );
    const error = await errorOf(
      service.submit(
        'u-student',
        'asg-1',
        { intent_id: INTENT, file_id: FILE } as never,
        'idem-file-1',
      ),
    );
    expect(error).toMatchObject({ code: 'LMS.ASSIGNMENT.FILE_NOT_USABLE' });
    expect(tables.lms_assignment_attempts.rows).toHaveLength(0);
    expect(tables.lms_attempt_versions.rows).toHaveLength(0);
    expect(tables.lms_submission_receipts.rows).toHaveLength(0);
    // With file purposes disabled (OWNER-FILE-001) a file-format assignment cannot be submitted at all.
    const dormant = buildFakePrisma();
    seedPublishedAssignment(dormant.tables, {
      submission_format: 'file_upload',
    });
    const refused = await errorOf(
      new LmsAttemptSubmitService(dormant.prisma as never).submit(
        'u-student',
        'asg-1',
        { intent_id: INTENT, file_id: FILE } as never,
        'idem-file-2',
      ),
    );
    expect(refused?.code).toBeDefined();
    expect(dormant.tables.lms_assignment_attempts.rows).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0654-001 FR-006: two concurrent submits of one intent converge on one numbered, version-bound attempt', async () => {
    jest.useFakeTimers({
      now: new Date('2026-11-20T10:30:00Z'),
      doNotFake: ['nextTick', 'setImmediate'],
    });
    try {
      const { prisma, tables } = buildFakePrisma();
      seedPublishedAssignment(tables);
      const service = new LmsAttemptSubmitService(prisma as never);
      const dto = { intent_id: INTENT, text: 'my work' } as never;
      const [a, b] = await Promise.all([
        service.submit('u-student', 'asg-1', dto, 'idem-race-1'),
        service.submit('u-student', 'asg-1', dto, 'idem-race-1'),
      ]);
      expect(a.attempt.id).toBe(b.attempt.id);
      expect(a.attempt.state).toBe(b.attempt.state);
      expect(tables.lms_assignment_attempts.rows).toHaveLength(1);
      expect(tables.lms_assignment_attempts.rows[0]).toMatchObject({
        attempt_no: 1,
        assignment_version: 2,
        policy_version: 1,
        intent_id: INTENT,
        idempotency_key: 'idem-race-1',
      });
      const retry = await service.submit(
        'u-student',
        'asg-1',
        dto,
        'idem-race-1',
      );
      expect(retry.attempt.state).toBe(a.attempt.state);
    } finally {
      jest.useRealTimers();
    }
  });

  it('BP-BLUEPRINT-0654-001 FR-006: a lost commit answer is INDETERMINATE and the retry shows the one committed attempt', async () => {
    jest.useFakeTimers({
      now: new Date('2026-11-20T10:30:00Z'),
      doNotFake: ['nextTick', 'setImmediate'],
    });
    try {
      const { prisma, tables } = buildFakePrisma();
      seedPublishedAssignment(tables);
      const service = new LmsAttemptSubmitService(prisma as never);
      const commit = prisma.$transaction.getMockImplementation()!;
      prisma.$transaction.mockImplementationOnce(
        async (fn: (tx: unknown) => Promise<unknown>) => {
          await commit(fn);
          throw new Error('connection lost');
        },
      );
      const dto = { intent_id: INTENT, text: 'x' } as never;
      const lost = await service.submit(
        'u-student',
        'asg-1',
        dto,
        'idem-lost-1',
      );
      expect(lost.attempt.state).toBe('INDETERMINATE');
      const retried = await service.submit(
        'u-student',
        'asg-1',
        dto,
        'idem-lost-1',
      );
      expect(retried.attempt.state).toBe('submitted');
      expect(tables.lms_assignment_attempts.rows).toHaveLength(1);
      const refused = await errorOf(
        service.submit(
          'u-student',
          'asg-1',
          { intent_id: INTENT, text: 'different' } as never,
          'idem-lost-1',
        ),
      );
      expect(refused).toMatchObject({
        code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      });
      expect(tables.lms_assignment_attempts.rows).toHaveLength(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('BP-BLUEPRINT-0654-001 FR-007: multipart uploads into assignment and submission storage are denied and file_urls cannot be sent', async () => {
    for (const method of [
      'uploadAssignmentFile',
      'uploadSubmissionFile',
    ] as const) {
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        AssignmentFileUploadsController.prototype[method],
      ) as unknown[];
      expect(guards).toContain(LmsAssignmentLegacyPathDeniedGuard);
    }
    expect(
      codeSync(() => new LmsAssignmentLegacyPathDeniedGuard().canActivate()),
    ).toBe('LMS.ASSIGNMENT.LEGACY_PATH_DENIED');
    expect(
      codeSync(() => assertNoLegacyFileUrls(['https://cdn.example/x.pdf'])),
    ).toBe('LMS.ASSIGNMENT.LEGACY_PATH_DENIED');
    const dto = plainToInstance(LmsAssignmentModelSubmitDto, {
      intent_id: INTENT,
      text: 'x',
      file_urls: ['https://x/y'],
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property)).toEqual(['file_urls']);
    // The submit path stores no URL list: its attempt version row never carries file_urls.
    jest.useFakeTimers({
      now: new Date('2026-11-20T10:30:00Z'),
      doNotFake: ['nextTick', 'setImmediate'],
    });
    try {
      const { prisma, tables } = buildFakePrisma();
      seedPublishedAssignment(tables);
      await new LmsAttemptSubmitService(prisma as never).submit(
        'u-student',
        'asg-1',
        { intent_id: INTENT, text: 'x' } as never,
        'idem-url-1',
      );
      for (const row of tables.lms_attempt_versions.rows)
        expect(row).not.toHaveProperty('file_urls');
    } finally {
      jest.useRealTimers();
    }
  });

  it('BP-BLUEPRINT-0654-001 FR-013: the learner is the verified principal and the identity cannot be supplied in the body or query', async () => {
    const prisma = journeyPrismaMock();
    withAssignment(prisma);
    withEnrolledLearner(prisma);
    await reader(prisma).publishedVersion(TENANT, LEARNER, ASSIGNMENT);
    expect(prisma.students.findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      profile_id: LEARNER,
      deleted_at: null,
    });
    const body = plainToInstance(LmsAssignmentModelSubmitDto, {
      intent_id: INTENT,
      text: 'x',
      student_id: 'someone-else',
      tenant_id: 'other',
    });
    const errors = await validate(body, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property).sort()).toEqual([
      'student_id',
      'tenant_id',
    ]);
    const listQuery = plainToInstance(LmsAssignmentJourneyPageQueryDto, {
      limit: 5,
      student_id: 'x',
    });
    expect(
      (
        await validate(listQuery, {
          whitelist: true,
          forbidNonWhitelisted: true,
        })
      ).map((e) => e.property),
    ).toEqual(['student_id']);
    // The attempt list for the caller is predicated on tenant, leaf, assignment and the caller's own student row.
    prisma.lms_assignment_attempts.findMany.mockResolvedValue([]);
    await reader(prisma).listMine(TENANT, LEARNER, ASSIGNMENT, {});
    expect(
      prisma.lms_assignment_attempts.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      assignment_id: ASSIGNMENT,
      student_id: STUDENT,
    });
  });

  it('BP-BLUEPRINT-0654-001 FR-014: the submit DTO needs a uuid intent, attempt lists cap at 100 and the learner routes carry the admission guard', async () => {
    expect(
      (
        await validate(
          plainToInstance(LmsAssignmentModelSubmitDto, { text: 'x' }),
        )
      ).map((e) => e.property),
    ).toContain('intent_id');
    expect(
      (
        await validate(
          plainToInstance(LmsAssignmentJourneyPageQueryDto, { limit: 101 }),
        )
      ).map((e) => e.property),
    ).toContain('limit');
    const prisma = journeyPrismaMock();
    withAssignment(prisma);
    withEnrolledLearner(prisma);
    prisma.lms_assignment_attempts.findMany.mockResolvedValue([]);
    await reader(prisma).listMine(TENANT, LEARNER, ASSIGNMENT, { limit: 9999 });
    expect(prisma.lms_assignment_attempts.findMany.mock.calls[0][0].take).toBe(
      101,
    );
    expect(
      Reflect.getMetadata(
        GUARDS_METADATA,
        LmsAssignmentJourneyLearnerController,
      ),
    ).toContain(LmsJourneyAdmissionGuard);
  });

  it('BP-BLUEPRINT-0654-001 FR-015: the journey is online-only and every learner route is denied by the admission guard under the first-school profile', () => {
    // no-store behaviour is proven on the real handlers in lms-assignment-journey-proof-http.spec.ts.
    const proto =
      LmsAssignmentJourneyLearnerController.prototype as unknown as Record<
        string,
        () => void
      >;
    const handlers = Object.getOwnPropertyNames(proto).filter(
      (name) => name !== 'constructor' && typeof proto[name] === 'function',
    );
    expect(handlers.length).toBeGreaterThanOrEqual(4);
    for (const name of handlers) {
      const operation = Reflect.getMetadata(
        LMS_JOURNEY_OPERATION_KEY,
        proto[name],
      ) as string | undefined;
      expect(Object.values(LMS_JOURNEY_OPERATION)).toContain(operation);
      const guard = new LmsJourneyAdmissionGuard(
        new Reflector(),
        () => 'FIRST_SCHOOL_PORTAL_V1',
      );
      const context = {
        getHandler: () => proto[name],
        getClass: () => LmsAssignmentJourneyLearnerController,
      };
      expect(codeSync(() => guard.canActivate(context as never))).toBe(
        'RELEASE.OPERATION.DISABLED',
      );
    }
  });
});
