import { ConflictException } from '@nestjs/common';
import { UniversityExamInvigilatorLifecycleService } from './university-exam-invigilator-lifecycle.service';
import { UniversityExamInvigilatorReplaceService } from './university-exam-invigilator-replace.service';
import { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';

/**
 * API_DESIGN_SPEC.md:38: an idempotency key is bound to the actor, the scope
 * and the effect-defining digest. A replayed invigilator intent answers only
 * the actor who recorded it, for the same body; any difference is the typed
 * 409 of the first write, never the stored answer.
 */
describe('FR-011 invigilator intent replay is bound to actor and body', () => {
  const TENANT = 'tenant-1';
  const ACTOR = 'officer-1';
  const INV = '00000000-0000-0000-0000-0000000000d1';
  const REPLACEMENT = '00000000-0000-0000-0000-0000000000d4';
  const OTHER_STAFF = '00000000-0000-0000-0000-0000000000d8';
  const INTENT = '00000000-0000-0000-0000-0000000000d5';
  const TRANSITION = '00000000-0000-0000-0000-0000000000d6';
  const MESSAGE = 'intent_id was already used for another transition';
  const asActor = universityTestContext(TENANT, ACTOR);
  const asOther = universityTestContext(TENANT, 'officer-2');

  const prisma = {
    university_exam_invigilators: { findFirst: jest.fn() },
    university_exam_invigilator_transitions: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  };
  const db = prisma as unknown as PrismaService;
  let lifecycle: UniversityExamInvigilatorLifecycleService;
  let replace: UniversityExamInvigilatorReplaceService;

  const recorded = (overrides: Record<string, unknown>) => ({
    id: TRANSITION,
    invigilator_id: INV,
    actor_user_id: ACTOR,
    base_version: 1,
    created_at: new Date('2026-05-10T10:00:00.000Z'),
    ...overrides,
  });
  const successor = {
    id: REPLACEMENT,
    staff_id: REPLACEMENT,
    lifecycle_status: 'assigned',
    lifecycle_version: 1,
    replaces_invigilator_id: INV,
    created_at: new Date('2026-05-10T10:00:00.000Z'),
  };

  beforeEach(() => {
    lifecycle = new UniversityExamInvigilatorLifecycleService(db);
    replace = new UniversityExamInvigilatorReplaceService(db, lifecycle);
    prisma.university_exam_invigilators.findFirst.mockResolvedValue(successor);
  });
  afterEach(() => jest.clearAllMocks());

  describe('transition', () => {
    const body = {
      expected_version: 1,
      to_status: 'assigned' as const,
      reason: ' Office allocation ',
      intent_id: INTENT,
    };
    const first = recorded({
      operation: 'transition',
      to_status: 'assigned',
      reason: 'Office allocation',
    });
    beforeEach(() =>
      prisma.university_exam_invigilator_transitions.findFirst.mockResolvedValue(
        first,
      ),
    );

    it('the recording actor with the same body gets the first answer', async () => {
      await expect(lifecycle.transition(asActor, INV, body)).resolves.toBe(
        first,
      );
    });
    it.each([
      ['another actor', asOther, body],
      ['another reason', asActor, { ...body, reason: 'Other' }],
      ['another expected_version', asActor, { ...body, expected_version: 2 }],
    ])('%s is the reused-intent 409', async (_label, context, dto) => {
      await expect(lifecycle.transition(context, INV, dto)).rejects.toThrow(
        MESSAGE,
      );
    });
  });

  describe('correct', () => {
    const body = {
      expected_version: 2,
      corrects_transition_id: TRANSITION,
      reason: 'Wrong slot',
      intent_id: INTENT,
    };
    const first = recorded({
      operation: 'correct',
      to_status: 'offered',
      reason: 'Wrong slot',
      base_version: 2,
    });
    beforeEach(() =>
      prisma.university_exam_invigilator_transitions.findFirst.mockResolvedValue(
        first,
      ),
    );

    it('the recording actor with the same body gets the first answer', async () => {
      await expect(lifecycle.correct(asActor, INV, body)).resolves.toBe(first);
    });
    it.each([
      ['another actor', asOther, body],
      ['another reason', asActor, { ...body, reason: 'Other' }],
      ['another expected_version', asActor, { ...body, expected_version: 3 }],
    ])('%s is the reused-intent 409', async (_label, context, dto) => {
      await expect(lifecycle.correct(context, INV, dto)).rejects.toThrow(
        MESSAGE,
      );
    });
  });

  describe('replace', () => {
    const body = {
      expected_version: 1,
      replacement_staff_id: REPLACEMENT,
      reason: 'Staff on leave',
      intent_id: INTENT,
    };
    const first = recorded({
      operation: 'replace',
      to_status: 'replaced',
      reason: 'Staff on leave',
    });
    beforeEach(() =>
      prisma.university_exam_invigilator_transitions.findFirst.mockResolvedValue(
        first,
      ),
    );

    it('the recording actor with the same body gets the first answer', async () => {
      await expect(replace.replace(asActor, INV, body)).resolves.toMatchObject({
        replaced: first,
        replacement: { id: REPLACEMENT },
      });
    });
    it.each([
      ['another actor', asOther, body],
      [
        'another replacement staff',
        asActor,
        { ...body, replacement_staff_id: OTHER_STAFF },
      ],
      ['another reason', asActor, { ...body, reason: 'Other' }],
      ['another expected_version', asActor, { ...body, expected_version: 2 }],
    ])('%s is the reused-intent 409', async (_label, context, dto) => {
      const error = await replace
        .replace(context, INV, dto)
        .catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).message).toBe(
        'intent_id was already used for another transition',
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });
});
