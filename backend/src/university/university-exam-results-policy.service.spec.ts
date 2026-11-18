import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import type { PrismaService } from '../prisma/prisma.service';
import { UniversityExamResultsService } from './university-exam-results.service';
import { universityTestContext } from './university-test-context.spec-helper';

describe('UniversityExamResultsService policy configuration and approvals', () => {
  const T = 'tenant-1';
  const ctx = universityTestContext(T, 'actor-1');
  const scoped = universityTestContext(T, 'actor-1', 'hod', 'org-1');
  const prisma = {
    $transaction: jest.fn(),
    security_audit_log: { create: jest.fn() },
    university_exam_grading_policies: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    university_exam_result_approvals: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    university_exam_mark_entries: { findFirst: jest.fn() },
    university_exam_conflict_declarations: { findFirst: jest.fn() },
    university_exam_registrations: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
  };
  const service = new UniversityExamResultsService(
    prisma as unknown as PrismaService,
  );
  const policyDto = {
    intent_id: 'i-1',
    policy_version: 2,
    moderation_required: true,
    board_approval_required: true,
    separation_required: true,
  };
  const p2002 = Object.assign(new Error('dup'), { code: 'P2002' });

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
      fn(prisma),
    );
  });

  describe('configurePolicy', () => {
    it('refuses a non tenant-wide actor before reading', async () => {
      await expect(
        service.configurePolicy(scoped, policyDto as never),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(
        prisma.university_exam_grading_policies.findFirst,
      ).not.toHaveBeenCalled();
    });

    it('refuses to switch board approval off', async () => {
      await expect(
        service.configurePolicy(ctx, {
          ...policyDto,
          board_approval_required: false,
        } as never),
      ).rejects.toBeInstanceOf(DomainException);
    });

    it('returns the replayed policy for the same intent, tenant-scoped', async () => {
      const replay = { id: 'p-1' };
      prisma.university_exam_grading_policies.findFirst.mockResolvedValueOnce(
        replay,
      );
      await expect(
        service.configurePolicy(ctx, policyDto as never),
      ).resolves.toBe(replay);
      expect(
        prisma.university_exam_grading_policies.findFirst,
      ).toHaveBeenCalledWith({
        where: { tenant_id: T, intent_id: 'i-1' },
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('creates the next version and audits it', async () => {
      prisma.university_exam_grading_policies.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ policy_version: 1 });
      prisma.university_exam_grading_policies.create.mockResolvedValue({
        id: 'p-2',
      });
      await expect(
        service.configurePolicy(ctx, policyDto as never),
      ).resolves.toEqual({
        id: 'p-2',
      });
      expect(
        prisma.university_exam_grading_policies.create,
      ).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: T,
          policy_version: 2,
          configured_by: 'actor-1',
        }),
      });
      expect(prisma.security_audit_log.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          event_type: 'university.exam_grading_policy.configured',
        }),
      });
    });

    it('accepts version 1 when no policy exists', async () => {
      prisma.university_exam_grading_policies.findFirst.mockResolvedValue(null);
      prisma.university_exam_grading_policies.create.mockResolvedValue({
        id: 'p-1',
      });
      await expect(
        service.configurePolicy(ctx, {
          ...policyDto,
          policy_version: 1,
        } as never),
      ).resolves.toEqual({ id: 'p-1' });
    });

    it('refuses an out-of-sequence version', async () => {
      prisma.university_exam_grading_policies.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ policy_version: 5 });
      await expect(
        service.configurePolicy(ctx, policyDto as never),
      ).rejects.toThrow('next version in sequence');
      expect(
        prisma.university_exam_grading_policies.create,
      ).not.toHaveBeenCalled();
    });

    it('maps a unique conflict to a typed state conflict', async () => {
      prisma.$transaction.mockRejectedValue(p2002);
      await expect(
        service.configurePolicy(ctx, policyDto as never),
      ).rejects.toThrow('changed concurrently');
    });

    it('rethrows other errors untouched', async () => {
      const boom = new Error('db down');
      prisma.$transaction.mockRejectedValue(boom);
      await expect(
        service.configurePolicy(ctx, policyDto as never),
      ).rejects.toBe(boom);
    });
  });

  describe('approveMark', () => {
    const dto = { intent_id: 'a-1', conflict_check: true };
    const policy = {
      moderation_required: true,
      board_approval_required: true,
      separation_required: true,
    };
    const ready = () => {
      prisma.university_exam_result_approvals.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ actor_user_id: 'moderator-1' });
      prisma.university_exam_grading_policies.findFirst.mockResolvedValue(
        policy,
      );
      prisma.university_exam_mark_entries.findFirst.mockResolvedValue({
        id: 'm-1',
        grader_user_id: 'grader-1',
        registration_id: 'r-1',
      });
      prisma.university_exam_registrations.findFirst.mockResolvedValue(null);
    };

    it('refuses a non tenant-wide actor', async () => {
      await expect(
        service.approveMark(scoped, 'm-1', 'moderation', dto as never),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('returns a replay for the same intent', async () => {
      prisma.university_exam_result_approvals.findFirst.mockResolvedValueOnce({
        id: 'ap',
      });
      await expect(
        service.approveMark(ctx, 'm-1', 'moderation', dto as never),
      ).resolves.toEqual({ id: 'ap' });
    });

    it('refuses when no policy is configured', async () => {
      prisma.university_exam_result_approvals.findFirst.mockResolvedValue(null);
      prisma.university_exam_grading_policies.findFirst.mockResolvedValue(null);
      await expect(
        service.approveMark(ctx, 'm-1', 'moderation', dto as never),
      ).rejects.toBeInstanceOf(DomainException);
    });

    it('404s a mark outside the tenant', async () => {
      prisma.university_exam_result_approvals.findFirst.mockResolvedValue(null);
      prisma.university_exam_grading_policies.findFirst.mockResolvedValue(
        policy,
      );
      prisma.university_exam_mark_entries.findFirst.mockResolvedValue(null);
      await expect(
        service.approveMark(ctx, 'm-1', 'moderation', dto as never),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(
        prisma.university_exam_mark_entries.findFirst,
      ).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'm-1', tenant_id: T } }),
      );
    });

    it('refuses board approval before moderation', async () => {
      ready();
      prisma.university_exam_result_approvals.findFirst
        .mockReset()
        .mockResolvedValue(null);
      await expect(
        service.approveMark(ctx, 'm-1', 'board', dto as never),
      ).rejects.toThrow('NOT_MODERATED');
    });

    it('audits and rethrows a separation refusal', async () => {
      ready();
      await expect(
        service.approveMark(
          universityTestContext(T, 'grader-1'),
          'm-1',
          'moderation',
          dto as never,
        ),
      ).rejects.toThrow('Separation of duties');
      expect(prisma.security_audit_log.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          event_type: 'university.exam_mark.approval_refused',
        }),
      });
      expect(
        prisma.university_exam_result_approvals.create,
      ).not.toHaveBeenCalled();
    });

    it('records a board approval and audits it', async () => {
      ready();
      prisma.university_exam_result_approvals.create.mockResolvedValue({
        id: 'ok',
      });
      await expect(
        service.approveMark(ctx, 'm-1', 'board', dto as never),
      ).resolves.toEqual({ id: 'ok' });
      expect(prisma.security_audit_log.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          event_type: 'university.exam_mark.board_approved',
        }),
      });
    });

    it('records a moderation approval when none exists yet', async () => {
      ready();
      prisma.university_exam_result_approvals.findFirst
        .mockReset()
        .mockResolvedValue(null);
      prisma.university_exam_result_approvals.create.mockResolvedValue({
        id: 'mod',
      });
      await expect(
        service.approveMark(ctx, 'm-1', 'moderation', dto as never),
      ).resolves.toEqual({ id: 'mod' });
    });

    it('maps a duplicate approval to a conflict and rethrows others', async () => {
      ready();
      prisma.$transaction.mockRejectedValueOnce(p2002);
      await expect(
        service.approveMark(ctx, 'm-1', 'board', dto as never),
      ).rejects.toThrow('already has that approval');
      ready();
      const boom = new Error('x');
      prisma.$transaction.mockRejectedValueOnce(boom);
      await expect(
        service.approveMark(ctx, 'm-1', 'board', dto as never),
      ).rejects.toBe(boom);
    });
  });
});
