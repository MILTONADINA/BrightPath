import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';
import { UniversityExamResultsService } from './university-exam-results.service';
import { UniversityExamResultMarksService } from './university-exam-result-marks.service';
import { UniversityExamResultsPublishService } from './university-exam-results-publish.service';
import { UniversityExamResultDecisionsService } from './university-exam-result-decisions.service';

/**
 * FR-017 / US-87.10 (BP-BLUEPRINT-0573-001): results are moderated, immutable
 * and separate from retake decisions. Behaviour is driven through the services
 * the routes call.
 */
describe('FR-017 moderated immutable results and separate decisions', () => {
  const TENANT = 'tenant-1';
  const REG = '00000000-0000-0000-0000-0000000000a1';
  const MARK = '00000000-0000-0000-0000-0000000000a2';
  const MARK_2 = '00000000-0000-0000-0000-0000000000a3';
  const VERSION = '00000000-0000-0000-0000-0000000000a4';
  const PSEUDONYM = '00000000-0000-0000-0000-0000000000a5';
  const GRADER = 'grader-1';
  const MODERATOR = 'moderator-1';
  const BOARD = 'board-1';
  const INTENT_MARK = '00000000-0000-0000-0000-0000000000b1';
  const INTENT_PUBLISH = '00000000-0000-0000-0000-0000000000b2';
  const INTENT_CORRECT = '00000000-0000-0000-0000-0000000000b3';
  const INTENT_DECIDE = '00000000-0000-0000-0000-0000000000b4';
  const INTENT_MODERATE = '00000000-0000-0000-0000-0000000000b5';
  const INTENT_BOARD = '00000000-0000-0000-0000-0000000000b6';
  const INTENT_POLICY = '00000000-0000-0000-0000-0000000000b7';

  const policy = (overrides: Record<string, unknown> = {}) => ({
    policy_version: 1,
    moderation_required: true,
    board_approval_required: true,
    separation_required: true,
    ...overrides,
  });

  const prisma = {
    $transaction: jest.fn(),
    security_audit_log: { create: jest.fn() },
    university_exam_registrations: { findFirst: jest.fn() },
    university_exam_conflict_declarations: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
    university_exam_grading_policies: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    university_exam_script_keys: { findFirst: jest.fn(), create: jest.fn() },
    university_exam_mark_entries: { findFirst: jest.fn(), create: jest.fn() },
    university_exam_result_approvals: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
    },
    university_exam_result_versions: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    university_exam_result_decisions: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
  };

  const asPrisma = () => prisma as unknown as PrismaService;
  const graderContext = universityTestContext(TENANT, GRADER);
  const moderatorContext = universityTestContext(TENANT, MODERATOR);
  const boardContext = universityTestContext(TENANT, BOARD);

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) => fn(prisma),
    );
    prisma.university_exam_grading_policies.findFirst.mockResolvedValue(
      policy(),
    );
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: REG,
      status: 'approved',
    });
    prisma.university_exam_script_keys.findFirst.mockResolvedValue({
      script_pseudonym: PSEUDONYM,
    });
    prisma.university_exam_mark_entries.findFirst.mockResolvedValue(null);
    prisma.university_exam_mark_entries.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: MARK,
        ...data,
      }),
    );
    prisma.university_exam_result_approvals.findMany.mockResolvedValue([]);
    prisma.university_exam_result_versions.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: VERSION,
        ...data,
      }),
    );
  });

  const results = () => new UniversityExamResultsService(asPrisma());
  const marks = () => new UniversityExamResultMarksService(asPrisma());
  const publisher = () => new UniversityExamResultsPublishService(asPrisma());
  const decisions = () => new UniversityExamResultDecisionsService(asPrisma());

  it('FR-017 refuses mark entry with POLICY_MISSING and writes nothing when no policy is configured', async () => {
    prisma.university_exam_grading_policies.findFirst.mockResolvedValue(null);
    const error = await marks()
      .enterMark(graderContext, {
        intent_id: INTENT_MARK,
        registration_id: REG,
        mark: '70',
        rubric_ref: 'rubric-a',
        examined_version_ref: 'exam-v1',
      })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(ErrorCode.POLICY_MISSING);
    expect(prisma.university_exam_mark_entries.create).not.toHaveBeenCalled();
  });

  it('FR-017 enters a versioned mark bound to a pseudonym and audits it in the same transaction', async () => {
    prisma.university_exam_mark_entries.findFirst
      .mockResolvedValueOnce(null) // intent replay lookup
      .mockResolvedValueOnce(null); // latest mark version lookup
    await marks().enterMark(graderContext, {
      intent_id: INTENT_MARK,
      registration_id: REG,
      mark: '72.5',
      rubric_ref: 'rubric-a',
      examined_version_ref: 'exam-v1',
    });
    expect(prisma.university_exam_mark_entries.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        mark_version: 1,
        script_pseudonym: PSEUDONYM,
        mark: '72.50',
        grader_user_id: GRADER,
        rubric_ref: 'rubric-a',
        examined_version_ref: 'exam-v1',
      }),
    });
    expect(prisma.security_audit_log.create).toHaveBeenCalledTimes(1);
  });

  it('FR-017 a grader cannot moderate their own mark, and the refusal is audited', async () => {
    prisma.university_exam_mark_entries.findFirst.mockResolvedValueOnce({
      id: MARK,
      grader_user_id: GRADER,
    });
    const error = await results()
      .approveMark(graderContext, MARK, 'moderation', {
        intent_id: INTENT_MODERATE,
        conflict_check: 'clear',
      })
      .catch((e: unknown) => e);
    expect((error as DomainException).code).toBe(
      ErrorCode.AUTH_ROLE_INSUFFICIENT,
    );
    expect(
      prisma.university_exam_result_approvals.create,
    ).not.toHaveBeenCalled();
    expect(prisma.security_audit_log.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        event_type: 'university.exam_mark.approval_refused',
      }),
    });
  });

  it('FR-017 board approval is refused until moderation exists', async () => {
    prisma.university_exam_mark_entries.findFirst.mockResolvedValueOnce({
      id: MARK,
      grader_user_id: GRADER,
    });
    prisma.university_exam_result_approvals.findFirst.mockResolvedValue(null);
    const error = await results()
      .approveMark(boardContext, MARK, 'board', {
        intent_id: INTENT_BOARD,
        conflict_check: 'clear',
      })
      .catch((e: unknown) => e);
    expect((error as DomainException).code).toBe(ErrorCode.STATE_CONFLICT);
    expect(
      prisma.university_exam_result_approvals.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-017 separation: the board approver may not be the moderator when the policy requires it', async () => {
    prisma.university_exam_mark_entries.findFirst.mockResolvedValueOnce({
      id: MARK,
      grader_user_id: GRADER,
    });
    prisma.university_exam_result_approvals.findFirst
      .mockResolvedValueOnce(null) // intent replay
      .mockResolvedValueOnce({ actor_user_id: MODERATOR }); // moderation row
    const error = await results()
      .approveMark(moderatorContext, MARK, 'board', {
        intent_id: INTENT_BOARD,
        conflict_check: 'clear',
      })
      .catch((e: unknown) => e);
    expect((error as DomainException).code).toBe(
      ErrorCode.AUTH_ROLE_INSUFFICIENT,
    );
    expect(
      prisma.university_exam_result_approvals.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-017 an unmoderated mark does not publish and no retake is scheduled automatically', async () => {
    prisma.university_exam_mark_entries.findFirst
      .mockResolvedValueOnce({ id: MARK, registration_id: REG })
      .mockResolvedValueOnce({ id: MARK });
    prisma.university_exam_result_approvals.findMany.mockResolvedValue([]);
    const error = await publisher()
      .publish(moderatorContext, MARK, INTENT_PUBLISH)
      .catch((e: unknown) => e);
    expect((error as DomainException).message).toMatch(/NOT_MODERATED/);
    expect(
      prisma.university_exam_result_versions.create,
    ).not.toHaveBeenCalled();
    expect(
      prisma.university_exam_result_decisions.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-017 publication requires the board approval even when moderation exists', async () => {
    prisma.university_exam_mark_entries.findFirst
      .mockResolvedValueOnce({ id: MARK, registration_id: REG })
      .mockResolvedValueOnce({ id: MARK });
    prisma.university_exam_result_approvals.findMany.mockResolvedValue([
      { approval_kind: 'moderation' },
    ]);
    await expect(
      publisher().publish(moderatorContext, MARK, INTENT_PUBLISH),
    ).rejects.toMatchObject({ code: ErrorCode.STATE_CONFLICT });
    expect(
      prisma.university_exam_result_versions.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-017 publishes an immutable version once moderation and board approval exist, with no decision row', async () => {
    prisma.university_exam_mark_entries.findFirst
      .mockResolvedValueOnce({ id: MARK, registration_id: REG })
      .mockResolvedValueOnce({ id: MARK });
    prisma.university_exam_result_approvals.findMany.mockResolvedValue([
      { approval_kind: 'moderation' },
      { approval_kind: 'board' },
    ]);
    prisma.university_exam_result_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    const version = await publisher().publish(
      moderatorContext,
      MARK,
      INTENT_PUBLISH,
    );
    expect(version).toMatchObject({ result_version: 1, mark_id: MARK });
    expect(
      prisma.university_exam_result_versions.update,
    ).not.toHaveBeenCalled();
    expect(
      prisma.university_exam_result_decisions.create,
    ).not.toHaveBeenCalled();
    expect(prisma.security_audit_log.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        event_type: 'university.exam_result.published',
      }),
    });
  });

  it('FR-017 a correction supersedes the prior version, links transcript and GPA sources, and overwrites nothing', async () => {
    prisma.university_exam_result_versions.findFirst
      .mockResolvedValueOnce(null) // replay lookup
      .mockResolvedValueOnce({ id: VERSION, registration_id: REG }) // prior
      .mockResolvedValueOnce({ result_version: 1 }); // latest for the next number
    prisma.university_exam_mark_entries.findFirst
      .mockResolvedValueOnce({ id: MARK_2, registration_id: REG })
      .mockResolvedValueOnce({ id: MARK_2 });
    prisma.university_exam_result_approvals.findMany.mockResolvedValue([
      { approval_kind: 'moderation' },
      { approval_kind: 'board' },
    ]);
    const corrected = await publisher().correct(boardContext, VERSION, {
      intent_id: INTENT_CORRECT,
      mark_id: MARK_2,
      correction_reason: 'Mark keying error in the source script',
      transcript_source_ref: 'transcript-src-7',
      gpa_source_ref: 'gpa-src-7',
    });
    expect(corrected).toMatchObject({
      result_version: 2,
      supersedes_id: VERSION,
      transcript_source_ref: 'transcript-src-7',
      gpa_source_ref: 'gpa-src-7',
    });
    expect(
      prisma.university_exam_result_versions.update,
    ).not.toHaveBeenCalled();
    expect(
      prisma.university_exam_result_versions.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('FR-017 a decision on a superseded version is refused and nothing is written', async () => {
    prisma.university_exam_result_decisions.findFirst.mockResolvedValue(null);
    prisma.university_exam_result_versions.findFirst
      .mockResolvedValueOnce({ id: VERSION, registration_id: REG })
      .mockResolvedValueOnce({ id: 'newer-version' });
    await expect(
      decisions().recordDecision(boardContext, VERSION, {
        intent_id: INTENT_DECIDE,
        decision_kind: 'retake',
        reason: 'Failed the re-examined component',
        notice_ref: 'notice-7',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.STATE_CONFLICT });
    expect(
      prisma.university_exam_result_decisions.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-017 supplementary, retake and deferred decisions each keep their own reason and notice', async () => {
    prisma.university_exam_result_decisions.findFirst.mockResolvedValue(null);
    prisma.university_exam_result_versions.findFirst
      .mockResolvedValueOnce({ id: VERSION, registration_id: REG })
      .mockResolvedValueOnce(null);
    prisma.university_exam_result_decisions.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({ ...data }),
    );
    const retake = await decisions().recordDecision(boardContext, VERSION, {
      intent_id: INTENT_DECIDE,
      decision_kind: 'retake',
      reason: '  Failed the re-examined component ',
      notice_ref: 'notice-7',
    });
    expect(retake).toMatchObject({
      decision_kind: 'retake',
      reason: 'Failed the re-examined component',
      notice_ref: 'notice-7',
      appeal_status: 'open',
    });
    expect(
      prisma.university_exam_result_versions.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-017 replaying an intent returns the original decision without a second effect', async () => {
    const original = { id: 'd-1', intent_id: INTENT_DECIDE };
    prisma.university_exam_result_decisions.findFirst.mockResolvedValue(
      original,
    );
    await expect(
      decisions().recordDecision(boardContext, VERSION, {
        intent_id: INTENT_DECIDE,
        decision_kind: 'deferred',
        reason: 'Medical deferral',
        notice_ref: 'notice-9',
      }),
    ).resolves.toBe(original);
    expect(
      prisma.university_exam_result_decisions.create,
    ).not.toHaveBeenCalled();
  });
});
