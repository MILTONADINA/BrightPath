import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { UniversityExamResultsPublishService } from './university-exam-results-publish.service';
import { universityTestContext } from './university-test-context.spec-helper';

describe('UniversityExamResultsPublishService guards and replays', () => {
  const T = 'tenant-1';
  const ctx = universityTestContext(T, 'actor-1');
  const scoped = universityTestContext(T, 'actor-1', 'hod', 'org-1');
  const prisma = {
    $transaction: jest.fn(),
    security_audit_log: { create: jest.fn() },
    university_exam_result_versions: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    university_exam_mark_entries: { findFirst: jest.fn() },
    university_exam_registrations: { findFirst: jest.fn() },
    university_exam_grading_policies: { findFirst: jest.fn() },
    university_exam_result_approvals: { findMany: jest.fn() },
  };
  const service = new UniversityExamResultsPublishService(
    prisma as unknown as PrismaService,
  );
  const correction = {
    intent_id: 'c-1',
    mark_id: 'm-2',
    correction_reason: 'clerical',
    transcript_source_ref: 't',
    gpa_source_ref: 'g',
  };
  const approvedFor = (markId: string) => {
    prisma.university_exam_grading_policies.findFirst.mockResolvedValue({
      moderation_required: true,
      board_approval_required: true,
      separation_required: true,
    });
    prisma.university_exam_mark_entries.findFirst.mockResolvedValueOnce({
      id: markId,
    });
    prisma.university_exam_result_approvals.findMany.mockResolvedValue([
      { approval_kind: 'moderation' },
      { approval_kind: 'board' },
    ]);
  };

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
      fn(prisma),
    );
  });

  it('refuses a school-scoped actor', async () => {
    await expect(service.publish(scoped, 'm', 'i')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(
      service.correct(scoped, 'v', correction as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('replays a publication and a correction by intent', async () => {
    prisma.university_exam_result_versions.findFirst.mockResolvedValue({
      id: 'v',
    });
    await expect(service.publish(ctx, 'm', 'i')).resolves.toEqual({ id: 'v' });
    await expect(
      service.correct(ctx, 'v', correction as never),
    ).resolves.toEqual({ id: 'v' });
    expect(
      prisma.university_exam_result_versions.findFirst,
    ).toHaveBeenCalledWith({
      where: { tenant_id: T, intent_id: 'c-1' },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('404s a mark outside the tenant', async () => {
    prisma.university_exam_result_versions.findFirst.mockResolvedValue(null);
    prisma.university_exam_mark_entries.findFirst.mockResolvedValue(null);
    await expect(service.publish(ctx, 'm', 'i')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('404s a correction of an unknown version or a mark of another registration', async () => {
    prisma.university_exam_result_versions.findFirst.mockResolvedValue(null);
    await expect(
      service.correct(ctx, 'v', correction as never),
    ).rejects.toThrow('Result version not found');
    prisma.university_exam_result_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'v', registration_id: 'r-1' });
    prisma.university_exam_mark_entries.findFirst.mockResolvedValueOnce({
      id: 'm-2',
      registration_id: 'r-2',
    });
    await expect(
      service.correct(ctx, 'v', correction as never),
    ).rejects.toThrow('Replacement mark not found');
    prisma.university_exam_result_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'v', registration_id: 'r-1' });
    prisma.university_exam_mark_entries.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.correct(ctx, 'v', correction as never),
    ).rejects.toThrow('Replacement mark not found');
  });

  it('refuses to publish a mark that is not the latest', async () => {
    prisma.university_exam_result_versions.findFirst.mockResolvedValue(null);
    prisma.university_exam_mark_entries.findFirst.mockResolvedValueOnce({
      id: 'm-1',
      registration_id: 'r-1',
    });
    approvedFor('m-newer');
    await expect(service.publish(ctx, 'm-1', 'i')).rejects.toThrow(
      'newer mark exists',
    );
  });

  it('writes a superseding correction version', async () => {
    prisma.university_exam_result_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'v-1', registration_id: 'r-1' })
      .mockResolvedValueOnce({ result_version: 1 });
    prisma.university_exam_mark_entries.findFirst.mockResolvedValueOnce({
      id: 'm-2',
      registration_id: 'r-1',
    });
    approvedFor('m-2');
    prisma.university_exam_result_versions.create.mockImplementation(
      ({ data }) => Promise.resolve({ id: 'v-2', ...data }),
    );
    await expect(
      service.correct(ctx, 'v-1', correction as never),
    ).resolves.toMatchObject({
      result_version: 2,
      supersedes_id: 'v-1',
      mark_id: 'm-2',
    });
  });

  it('maps a unique race to a state conflict and rethrows others', async () => {
    const p2002 = Object.assign(new Error('dup'), { code: 'P2002' });
    for (const [failure, expected] of [
      [p2002, 'already published'],
      [new Error('db'), 'db'],
    ] as const) {
      prisma.university_exam_result_versions.findFirst.mockResolvedValueOnce(
        null,
      );
      prisma.university_exam_mark_entries.findFirst.mockResolvedValueOnce({
        id: 'm-1',
        registration_id: 'r-1',
      });
      approvedFor('m-1');
      prisma.$transaction.mockRejectedValueOnce(failure);
      await expect(service.publish(ctx, 'm-1', 'i')).rejects.toThrow(expected);
    }
  });
});
