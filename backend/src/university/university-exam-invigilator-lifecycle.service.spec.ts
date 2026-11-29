import { ConflictException, NotFoundException } from '@nestjs/common';
import { UniversityExamInvigilatorLifecycleService } from './university-exam-invigilator-lifecycle.service';
import { UniversityExamInvigilatorReplaceService } from './university-exam-invigilator-replace.service';
import { UniversityExamInvigilatorPolicyService } from './university-exam-invigilator-policy.service';
import { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';

describe('FR-011 invigilator lifecycle, replacement and policy', () => {
  const TENANT = 'tenant-1';
  const ACTOR = 'officer-1';
  const INV = '00000000-0000-0000-0000-0000000000d1';
  const SLOT = '00000000-0000-0000-0000-0000000000d2';
  const STAFF = '00000000-0000-0000-0000-0000000000d3';
  const REPLACEMENT = '00000000-0000-0000-0000-0000000000d4';
  const INTENT = '00000000-0000-0000-0000-0000000000d5';
  const TRANSITION = '00000000-0000-0000-0000-0000000000d6';
  const context = universityTestContext(TENANT, ACTOR);
  // Africa/Lusaka is UTC+2; the frozen instant is 2026-05-10T10:00:00Z.
  const NOW = new Date('2026-05-10T10:00:00.000Z');

  const prisma = {
    tenants: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    university_exam_invigilators: {
      findFirst: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    university_exam_invigilator_transitions: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    university_exam_invigilator_policies: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    university_exam_invigilator_acknowledgments: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    university_exam_timetable: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  };
  const db = prisma as unknown as PrismaService;
  let lifecycle: UniversityExamInvigilatorLifecycleService;
  let replacement: UniversityExamInvigilatorReplaceService;
  let policy: UniversityExamInvigilatorPolicyService;

  const row = (overrides: Record<string, unknown> = {}) => ({
    id: INV,
    tenant_id: TENANT,
    tertiary_exam_timetable_id: SLOT,
    staff_id: STAFF,
    exam_venue_id: null,
    lifecycle_status: 'offered',
    lifecycle_version: 1,
    replaces_invigilator_id: null,
    ...overrides,
  });

  const transitionBody = {
    expected_version: 1,
    to_status: 'assigned' as const,
    reason: ' Office allocation ',
    intent_id: INTENT,
  };

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(NOW);
    lifecycle = new UniversityExamInvigilatorLifecycleService(db);
    replacement = new UniversityExamInvigilatorReplaceService(db, lifecycle);
    policy = new UniversityExamInvigilatorPolicyService(db);
    prisma.tenants.findFirst.mockResolvedValue({ timezone: 'Africa/Lusaka' });
    prisma.university_exam_invigilators.findFirst.mockImplementation(
      ({ where }: { where: { staff_id?: string } }) =>
        Promise.resolve(where.staff_id ? null : row()),
    );
    prisma.university_exam_invigilators.updateMany.mockResolvedValue({
      count: 1,
    });
    prisma.university_exam_invigilator_transitions.findFirst.mockResolvedValue(
      null,
    );
    prisma.university_exam_invigilator_transitions.create.mockResolvedValue({
      id: TRANSITION,
    });
    prisma.university_exam_invigilator_policies.findFirst.mockResolvedValue({
      policy_version: 1,
      acknowledgment_required: true,
    });
    prisma.staff.findFirst.mockResolvedValue({ id: REPLACEMENT });
    prisma.university_exam_invigilator_acknowledgments.findFirst.mockResolvedValue(
      { id: 'ack-1' },
    );
    prisma.university_exam_invigilators.create.mockResolvedValue({
      id: 'new-row',
    });
    prisma.$transaction.mockImplementation(
      (callback: (tx: PrismaService) => unknown) => callback(db),
    );
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  describe('transitions', () => {
    it('FR-011: moves an offered assignment to assigned and records actor, reason, base and local and canonical time', async () => {
      await lifecycle.transition(context, INV, transitionBody);

      expect(
        prisma.university_exam_invigilators.updateMany,
      ).toHaveBeenCalledWith({
        where: {
          id: INV,
          tenant_id: TENANT,
          lifecycle_version: 1,
          lifecycle_status: 'offered',
        },
        data: { lifecycle_status: 'assigned', lifecycle_version: 2 },
      });
      expect(
        prisma.university_exam_invigilator_transitions.create,
      ).toHaveBeenCalledWith({
        data: {
          tenant_id: TENANT,
          invigilator_id: INV,
          operation: 'transition',
          from_status: 'offered',
          to_status: 'assigned',
          base_version: 1,
          resulting_version: 2,
          reason: 'Office allocation',
          actor_user_id: ACTOR,
          intent_id: INTENT,
          local_time: new Date('2026-05-10T12:00:00.000Z'),
          clock_timezone: 'Africa/Lusaka',
          transitioned_instant: NOW,
        },
      });
    });

    it('FR-011: refuses a transition the lifecycle does not allow, without writing', async () => {
      prisma.university_exam_invigilators.findFirst.mockResolvedValue(
        row({ lifecycle_status: 'declined' }),
      );

      await expect(
        lifecycle.transition(context, INV, {
          ...transitionBody,
          to_status: 'confirmed',
        }),
      ).rejects.toThrow(ConflictException);
      expect(
        prisma.university_exam_invigilators.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('FR-011: a stale base version is refused and a role label cannot transition', async () => {
      prisma.university_exam_invigilators.findFirst.mockResolvedValue(
        row({ lifecycle_version: 3 }),
      );

      await expect(
        lifecycle.transition(context, INV, transitionBody),
      ).rejects.toThrow(
        'Invigilator assignment changed; re-read it before transitioning',
      );
      expect(
        prisma.university_exam_invigilators.updateMany,
      ).not.toHaveBeenCalled();
      expect(
        prisma.university_exam_invigilator_transitions.create,
      ).not.toHaveBeenCalled();
    });

    it('FR-011: a racing transition that loses the compare-and-set conflicts with no record', async () => {
      prisma.university_exam_invigilators.updateMany.mockResolvedValue({
        count: 0,
      });

      await expect(
        lifecycle.transition(context, INV, transitionBody),
      ).rejects.toThrow(ConflictException);
      expect(
        prisma.university_exam_invigilator_transitions.create,
      ).not.toHaveBeenCalled();
    });

    it('FR-011: a replayed intent returns the original transition without a second write', async () => {
      const original = {
        id: TRANSITION,
        invigilator_id: INV,
        to_status: 'assigned',
        operation: 'transition',
        actor_user_id: ACTOR,
        reason: 'Office allocation',
        base_version: 1,
      };
      prisma.university_exam_invigilator_transitions.findFirst.mockResolvedValue(
        original,
      );

      await expect(
        lifecycle.transition(context, INV, transitionBody),
      ).resolves.toBe(original);
      expect(
        prisma.university_exam_invigilators.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('FR-011: an intent reused for another assignment conflicts', async () => {
      prisma.university_exam_invigilator_transitions.findFirst.mockResolvedValue(
        {
          id: TRANSITION,
          invigilator_id: 'other',
          to_status: 'assigned',
          operation: 'transition',
        },
      );

      await expect(
        lifecycle.transition(context, INV, transitionBody),
      ).rejects.toThrow(ConflictException);
    });

    it('FR-011: an assignment in another tenant is not found', async () => {
      prisma.university_exam_invigilators.findFirst.mockResolvedValue(null);

      await expect(
        lifecycle.transition(context, INV, transitionBody),
      ).rejects.toThrow(NotFoundException);
      expect(
        prisma.university_exam_invigilators.findFirst,
      ).toHaveBeenCalledWith({
        where: { id: INV, tenant_id: TENANT },
      });
    });
  });

  describe('corrections', () => {
    it('FR-011: corrects the latest transition with its own record and keeps the corrected one', async () => {
      prisma.university_exam_invigilators.findFirst.mockResolvedValue(
        row({ lifecycle_status: 'assigned', lifecycle_version: 2 }),
      );
      prisma.university_exam_invigilator_transitions.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          id: TRANSITION,
          operation: 'transition',
          from_status: 'offered',
          to_status: 'assigned',
        });

      await lifecycle.correct(context, INV, {
        expected_version: 2,
        corrects_transition_id: TRANSITION,
        reason: 'Wrong slot confirmed',
        intent_id: INTENT,
      });

      expect(
        prisma.university_exam_invigilators.updateMany,
      ).toHaveBeenCalledWith({
        where: expect.objectContaining({
          lifecycle_status: 'assigned',
          lifecycle_version: 2,
        }),
        data: { lifecycle_status: 'offered', lifecycle_version: 3 },
      });
      expect(
        prisma.university_exam_invigilator_transitions.create,
      ).toHaveBeenCalledWith({
        data: expect.objectContaining({
          operation: 'correct',
          from_status: 'assigned',
          to_status: 'offered',
          base_version: 2,
          resulting_version: 3,
        }),
      });
    });

    it('FR-011: a correction that does not name the latest transition is refused', async () => {
      prisma.university_exam_invigilators.findFirst.mockResolvedValue(
        row({ lifecycle_status: 'assigned', lifecycle_version: 2 }),
      );
      prisma.university_exam_invigilator_transitions.findFirst.mockResolvedValueOnce(
        null,
      );
      prisma.university_exam_invigilator_transitions.findFirst.mockResolvedValueOnce(
        {
          id: 'older',
          operation: 'transition',
          from_status: 'offered',
          to_status: 'assigned',
        },
      );

      await expect(
        lifecycle.correct(context, INV, {
          expected_version: 2,
          corrects_transition_id: TRANSITION,
          reason: 'x',
          intent_id: INTENT,
        }),
      ).rejects.toThrow('Only the latest transition can be corrected');
      expect(
        prisma.university_exam_invigilator_transitions.create,
      ).not.toHaveBeenCalled();
    });

    it('FR-011: a replacement cannot be corrected', async () => {
      prisma.university_exam_invigilators.findFirst.mockResolvedValue(
        row({ lifecycle_status: 'replaced', lifecycle_version: 2 }),
      );
      prisma.university_exam_invigilator_transitions.findFirst.mockResolvedValueOnce(
        null,
      );
      prisma.university_exam_invigilator_transitions.findFirst.mockResolvedValueOnce(
        {
          id: TRANSITION,
          operation: 'replace',
          from_status: 'offered',
          to_status: 'replaced',
        },
      );

      await expect(
        lifecycle.correct(context, INV, {
          expected_version: 2,
          corrects_transition_id: TRANSITION,
          reason: 'x',
          intent_id: INTENT,
        }),
      ).rejects.toThrow('A replacement cannot be corrected');
    });
  });

  describe('replacement', () => {
    const replaceBody = {
      expected_version: 1,
      replacement_staff_id: REPLACEMENT,
      reason: 'Staff on leave',
      intent_id: INTENT,
    };

    it('FR-011: without an acknowledgment policy the replacement is refused', async () => {
      prisma.university_exam_invigilator_policies.findFirst.mockResolvedValue(
        null,
      );

      await expect(
        replacement.replace(context, INV, replaceBody),
      ).rejects.toThrow('Invigilator acknowledgment policy is not configured');
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('FR-011: a replacement with expired staff authority is refused and the old assignment is kept', async () => {
      prisma.staff.findFirst.mockResolvedValue(null);

      await expect(
        replacement.replace(context, INV, replaceBody),
      ).rejects.toThrow(
        'Replacement staff authority is not current for this tenant',
      );
      expect(
        prisma.university_exam_invigilators.updateMany,
      ).not.toHaveBeenCalled();
      expect(prisma.university_exam_invigilators.create).not.toHaveBeenCalled();
    });

    it('FR-011: replacement retires the old assignment, records the transition and starts the acknowledged replacement assigned', async () => {
      const result = await replacement.replace(context, INV, replaceBody);

      expect(
        prisma.university_exam_invigilators.updateMany,
      ).toHaveBeenCalledWith({
        where: expect.objectContaining({ id: INV, lifecycle_version: 1 }),
        data: { lifecycle_status: 'replaced', lifecycle_version: 2 },
      });
      expect(
        prisma.university_exam_invigilator_transitions.create,
      ).toHaveBeenCalledWith({
        data: expect.objectContaining({
          operation: 'replace',
          from_status: 'offered',
          to_status: 'replaced',
          reason: 'Staff on leave',
        }),
      });
      expect(prisma.university_exam_invigilators.create).toHaveBeenCalledWith({
        data: {
          tenant_id: TENANT,
          tertiary_exam_timetable_id: SLOT,
          staff_id: REPLACEMENT,
          exam_venue_id: null,
          lifecycle_status: 'assigned',
          lifecycle_version: 1,
          replaces_invigilator_id: INV,
        },
      });
      expect(result).toMatchObject({ replacement: { id: 'new-row' } });
    });

    it('FR-011: a replacement under the acknowledgment policy with no recorded acknowledgment is refused and the history is kept', async () => {
      prisma.university_exam_invigilator_acknowledgments.findFirst.mockResolvedValue(
        null,
      );

      await expect(
        replacement.replace(context, INV, replaceBody),
      ).rejects.toThrow(
        'Replacement invigilator has no acknowledgment under the policy; replacement refused',
      );
      expect(
        prisma.university_exam_invigilators.updateMany,
      ).not.toHaveBeenCalled();
      expect(
        prisma.university_exam_invigilator_transitions.create,
      ).not.toHaveBeenCalled();
      expect(prisma.university_exam_invigilators.create).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('FR-011: with the acknowledgment flag off the replacement starts assigned without an acknowledgment', async () => {
      prisma.university_exam_invigilator_policies.findFirst.mockResolvedValue({
        policy_version: 2,
        acknowledgment_required: false,
      });
      prisma.university_exam_invigilator_acknowledgments.findFirst.mockResolvedValue(
        null,
      );

      await replacement.replace(context, INV, replaceBody);

      expect(prisma.university_exam_invigilators.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ lifecycle_status: 'assigned' }),
      });
    });

    it('FR-011: a staff member already holding an active assignment on the slot conflicts', async () => {
      prisma.university_exam_invigilators.findFirst
        .mockResolvedValueOnce(row())
        .mockResolvedValueOnce({ id: 'dup' });

      await expect(
        replacement.replace(context, INV, replaceBody),
      ).rejects.toThrow('This staff member is already assigned to the slot');
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('FR-011: a replayed replace intent returns the recorded transition; reuse elsewhere conflicts', async () => {
      const recorded = {
        id: TRANSITION,
        invigilator_id: INV,
        operation: 'replace',
        to_status: 'replaced',
        actor_user_id: ACTOR,
        reason: 'Staff on leave',
        base_version: 1,
      };
      const successor = row({
        id: REPLACEMENT,
        staff_id: REPLACEMENT,
        lifecycle_status: 'assigned',
        replaces_invigilator_id: INV,
      });
      prisma.university_exam_invigilator_transitions.findFirst.mockResolvedValue(
        recorded,
      );
      prisma.university_exam_invigilators.findFirst.mockResolvedValueOnce(
        successor,
      );
      // The replay answers the first write's body, rebuilt from the stored rows.
      await expect(
        replacement.replace(context, INV, replaceBody),
      ).resolves.toEqual({ replaced: recorded, replacement: successor });
      expect(
        prisma.university_exam_invigilators.findFirst.mock.calls.at(-1)?.[0],
      ).toMatchObject({
        where: { tenant_id: TENANT, replaces_invigilator_id: INV },
      });
      prisma.university_exam_invigilators.findFirst.mockResolvedValueOnce(null);
      await expect(
        replacement.replace(context, INV, replaceBody),
      ).rejects.toBeInstanceOf(NotFoundException);
      prisma.university_exam_invigilator_transitions.findFirst.mockResolvedValue(
        { ...recorded, operation: 'transition' },
      );
      await expect(
        replacement.replace(context, INV, replaceBody),
      ).rejects.toThrow('intent_id was already used for another transition');
      prisma.university_exam_invigilator_transitions.findFirst.mockResolvedValue(
        { ...recorded, invigilator_id: 'other' },
      );
      await expect(
        replacement.replace(context, INV, replaceBody),
      ).rejects.toThrow('intent_id was already used for another transition');
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('FR-011: an assignment without a slot cannot satisfy the acknowledgment policy', async () => {
      prisma.university_exam_invigilators.findFirst.mockImplementation(
        ({ where }: { where: { staff_id?: string } }) =>
          Promise.resolve(
            where.staff_id ? null : row({ tertiary_exam_timetable_id: null }),
          ),
      );
      await expect(
        replacement.replace(context, INV, replaceBody),
      ).rejects.toThrow('has no acknowledgment under the policy');
      expect(
        prisma.university_exam_invigilator_acknowledgments.findFirst,
      ).not.toHaveBeenCalled();
    });

    it('FR-011: a concurrent replacement is a conflict; other failures propagate', async () => {
      prisma.$transaction.mockRejectedValueOnce(
        Object.assign(new Error('dup'), { code: 'P2002' }),
      );
      await expect(
        replacement.replace(context, INV, replaceBody),
      ).rejects.toThrow('Replacement was recorded concurrently');
      const boom = new Error('down');
      prisma.$transaction.mockRejectedValueOnce(boom);
      await expect(replacement.replace(context, INV, replaceBody)).rejects.toBe(
        boom,
      );
    });

    it('FR-011: a replacement of a cancelled assignment is refused', async () => {
      prisma.university_exam_invigilators.findFirst.mockResolvedValue(
        row({ lifecycle_status: 'cancelled' }),
      );

      await expect(
        replacement.replace(context, INV, replaceBody),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('acknowledgment policy', () => {
    it('FR-011: the first policy version is recorded and later versions append', async () => {
      prisma.university_exam_invigilator_policies.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ policy_version: 1 });
      prisma.university_exam_invigilator_policies.create.mockResolvedValue({
        id: 'p',
      });

      await policy.setPolicy(context, {
        acknowledgment_required: true,
        reason: 'Senate rule',
        intent_id: INTENT,
      });
      await policy.setPolicy(context, {
        acknowledgment_required: false,
        reason: 'Revised',
        intent_id: '00000000-0000-0000-0000-0000000000d7',
      });

      const calls =
        prisma.university_exam_invigilator_policies.create.mock.calls;
      expect(calls[0][0].data.policy_version).toBe(1);
      expect(calls[1][0].data.policy_version).toBe(2);
    });

    it('FR-011: a replayed policy intent returns the stored version without a write', async () => {
      const stored = { id: 'p1', acknowledgment_required: true };
      prisma.university_exam_invigilator_policies.findFirst.mockResolvedValue(
        stored,
      );

      await expect(
        policy.setPolicy(context, {
          acknowledgment_required: true,
          reason: 'Senate rule',
          intent_id: INTENT,
        }),
      ).resolves.toBe(stored);
      expect(
        prisma.university_exam_invigilator_policies.create,
      ).not.toHaveBeenCalled();
    });
  });
});
