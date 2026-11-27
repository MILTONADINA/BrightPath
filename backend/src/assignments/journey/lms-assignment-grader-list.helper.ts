import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { LMS_JOURNEY_CAPABILITY } from '../../common/capabilities/lms-assignment-journey.capabilities';
import {
  type JourneyAssignmentScope,
  assertJourneyStaffAuthority,
  journeyNotFound,
  journeyPageSize,
  resolveJourneyAssignment,
} from '../lms-assignment-journey.helper';
import {
  GRADER_VISIBLE_ATTEMPT_STATES,
  attemptFacts,
  attemptMaxScore,
} from './lms-assignment-attempt.helper';
import {
  type JourneyFileState,
  LMS_JOURNEY_FILE_STATE_PORT,
  type LmsJourneyFileStatePort,
} from './lms-assignment-file-state.port';
import type {
  LmsAssignmentJourneyGraderAttemptDto,
  LmsAssignmentJourneyGraderAttemptPageDto,
  LmsAssignmentJourneyGraderAttemptQueryDto,
} from '../dto/lms-assignment-journey.dto';

/**
 * FR-008 / US-64.3 list authority: exact grade capability AND a current staff assignment on
 * the class/offering. Unlike a write on a known attempt, a list must not even confirm that
 * the assignment exists, so a revoked grant answers the same neutral 404 as a stale
 * assignment, another school's assignment or a missing one.
 */
export async function assertGraderListAuthority(
  prisma: PrismaService,
  scope: JourneyAssignmentScope,
  actorId: string,
): Promise<void> {
  try {
    await assertJourneyStaffAuthority(
      prisma,
      scope,
      actorId,
      LMS_JOURNEY_CAPABILITY.GRADE,
    );
  } catch (error) {
    if (
      error instanceof DomainException &&
      error.code === ErrorCode.LMS_ASSIGNMENT_CAPABILITY_REQUIRED
    ) {
      throw journeyNotFound();
    }
    throw error;
  }
}

function displayName(row: {
  first_name: string;
  last_name: string;
  preferred_name: string | null;
}): string | null {
  const given = (row.preferred_name ?? row.first_name ?? '').trim();
  const name = `${given} ${(row.last_name ?? '').trim()}`.trim();
  return name.length ? name : null;
}

/**
 * Grader attempt list (FR-008, US-64.3) over feature 65's attempts (DC-1). Every query
 * predicates tenant, school leaf (derived from the assignment's class, never from the client)
 * and the assignment or its attempts. The version shown is the attempt's policy version.
 * Learners are projected to an opaque reference and a display name only.
 */
@Injectable()
export class LmsAssignmentGraderList {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(LMS_JOURNEY_FILE_STATE_PORT)
    private readonly files: LmsJourneyFileStatePort,
  ) {}

  async list(
    tenantId: string,
    actorId: string,
    assignmentId: string,
    query: LmsAssignmentJourneyGraderAttemptQueryDto,
  ): Promise<LmsAssignmentJourneyGraderAttemptPageDto> {
    const scope = await resolveJourneyAssignment(
      this.prisma,
      tenantId,
      assignmentId,
    );
    await assertGraderListAuthority(this.prisma, scope, actorId);
    const where = {
      tenant_id: tenantId,
      organization_id: scope.organizationId,
    };
    const take = journeyPageSize(query.limit);
    // A draft is learner-private; the grader sees attempts that were submitted at least once.
    const rows = await this.prisma.lms_assignment_attempts.findMany({
      where: {
        ...where,
        assignment_id: assignmentId,
        state: { in: [...GRADER_VISIBLE_ATTEMPT_STATES] },
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
      },
      orderBy: { id: 'asc' },
      take: take + 1,
      select: {
        id: true,
        attempt_no: true,
        policy_version: true,
        student_id: true,
        state: true,
      },
    });
    const page = rows.slice(0, take);
    if (!page.length) return { data: [], nextCursor: null };

    const studentIds = [...new Set(page.map((r) => r.student_id))];
    const policyVersions = [...new Set(page.map((r) => r.policy_version))];
    const [students, bounds, facts] = await Promise.all([
      this.prisma.students.findMany({
        where: { ...where, id: { in: studentIds } },
        select: {
          id: true,
          first_name: true,
          last_name: true,
          preferred_name: true,
          profile_id: true,
        },
        take: studentIds.length,
      }),
      Promise.all(
        policyVersions.map((v) => attemptMaxScore(this.prisma, scope, v)),
      ),
      Promise.all(page.map((r) => attemptFacts(this.prisma, scope, r.id))),
    ]);
    const studentById = new Map(students.map((s) => [s.id, s]));
    const boundByVersion = new Map(
      policyVersions.map((v, i) => [v, bounds[i]]),
    );
    const fileRows = page.flatMap((r, i) =>
      facts[i].fileId
        ? [{ attempt_id: r.id, file_id: facts[i].fileId as string }]
        : [],
    );
    const fileStates = await this.fileStates(
      scope,
      page,
      studentById,
      fileRows,
    );

    const data: LmsAssignmentJourneyGraderAttemptDto[] = await Promise.all(
      page.map(async (row, i) => {
        const latest = await this.prisma.assignment_results.findFirst({
          where: { ...where, attempt_id: row.id },
          orderBy: { result_version: 'desc' },
          select: { id: true, result_version: true },
        });
        const student = studentById.get(row.student_id);
        const bound = boundByVersion.get(row.policy_version);
        return {
          attemptId: row.id,
          attemptNo: row.attempt_no,
          versionId: bound?.policyVersionId ?? null,
          versionNo: row.policy_version,
          maxScore: bound?.maxScore ? bound.maxScore.toString() : null,
          outcome: row.state,
          receiptAt: facts[i].receiptAt
            ? facts[i].receiptAt.toISOString()
            : null,
          lateness: facts[i]
            .lateness as LmsAssignmentJourneyGraderAttemptDto['lateness'],
          files: fileRows
            .filter((f) => f.attempt_id === row.id)
            .map((f) => ({
              fileId: f.file_id,
              state: fileStates.get(f.file_id) ?? 'UNKNOWN',
            })),
          latestResultId: latest?.id ?? null,
          latestResultVersion: latest?.result_version ?? null,
          learner: {
            studentRef: row.student_id,
            displayName: student ? displayName(student) : null,
          },
        };
      }),
    );
    return {
      data,
      nextCursor: rows.length > take ? page[page.length - 1].id : null,
    };
  }

  /** File states through the port, asked per owning learner principal. */
  private async fileStates(
    scope: JourneyAssignmentScope,
    page: readonly { id: string; student_id: string }[],
    studentById: ReadonlyMap<string, { profile_id: string | null }>,
    fileRows: readonly { attempt_id: string; file_id: string }[],
  ): Promise<Map<string, JourneyFileState>> {
    const byOwner = new Map<string, string[]>();
    for (const file of fileRows) {
      const attempt = page.find((p) => p.id === file.attempt_id);
      const owner = attempt
        ? studentById.get(attempt.student_id)?.profile_id
        : null;
      if (!owner) continue; // No principal: the state stays UNKNOWN.
      byOwner.set(owner, [...(byOwner.get(owner) ?? []), file.file_id]);
    }
    const merged = new Map<string, JourneyFileState>();
    for (const [owner, fileIds] of byOwner) {
      const states = await this.files.statesFor({
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        ownerPrincipalId: owner,
        fileIds,
      });
      for (const [id, state] of states) merged.set(id, state);
    }
    return merged;
  }
}
