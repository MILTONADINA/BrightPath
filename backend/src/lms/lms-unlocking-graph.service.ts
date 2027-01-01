import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { lockSchoolGrants } from '../auth/role-grants/role-grant-rules.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { lmsDatabaseNow } from './lms-database-clock.helper';
import type { LmsUnlockingGraphDto } from './dto/lms-discussion-unlocking.dto';
import {
  type LmsDiscussionActor,
  assertLmsSchoolInScope,
  lmsRequestDigest,
} from './lms-discussion-unlocking.helper';
import {
  findLmsPrerequisiteCycle,
  normalizeLmsEdges,
} from './lms-prerequisite-graph.helper';
import {
  assertLmsCourseModules,
  lmsUnlockingIntentConflict,
} from './lms-unlocking-modules.helper';

function versionConflict(): never {
  throw new DomainException(
    ErrorCode.LMS_PREREQUISITE_VERSION_CONFLICT,
    'The prerequisite graph version is no longer current.',
  );
}

/**
 * Prerequisite graph versions and overrides (FR-014, US-67.6). Contract level
 * only until the module-aggregate ADR (O-67-2) is accepted: modules are the
 * course's `course_units`, edges are saved as an immutable version with
 * compare-and-set on the version number, and a cycle is refused with the
 * offending edge named. An override never edits history: it appends a
 * reasoned record (LmsUnlockingOverrideService).
 * A version is stamped like an override, with the database clock read under
 * the same school lock, so the two are ordered: a newer version ends a
 * prerequisite override.
 */
@Injectable()
export class LmsUnlockingGraphService {
  constructor(private readonly prisma: PrismaService) {}

  async saveGraph(
    actor: LmsDiscussionActor,
    courseId: string,
    dto: LmsUnlockingGraphDto,
  ) {
    const org = assertLmsSchoolInScope(actor, dto.organization_id);
    const edges = normalizeLmsEdges(dto.edges);
    const digest = lmsRequestDigest('graph', {
      courseId,
      org,
      base: dto.base_version,
      edges,
    });
    return this.prisma.$transaction(async (tx) => {
      await lockSchoolGrants(tx, actor.tenantId, org);
      const prior = await tx.lms_prerequisite_graph_versions.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
      });
      if (prior) {
        if (prior.request_digest !== digest) lmsUnlockingIntentConflict();
        return { graph_version: prior.version, course_id: prior.course_id };
      }
      const moduleIds = new Set(
        edges.flatMap((e) => [e.module_id, e.requires_module_id]),
      );
      await assertLmsCourseModules(tx, actor.tenantId, courseId, moduleIds);
      const cycle = findLmsPrerequisiteCycle(edges);
      if (cycle) {
        throw new DomainException(
          ErrorCode.LMS_PREREQUISITE_CYCLE,
          'The prerequisite graph contains a cycle.',
          { edge: cycle },
        );
      }
      const current = await tx.lms_prerequisite_graph_versions.findFirst({
        where: {
          tenant_id: actor.tenantId,
          organization_id: org,
          course_id: courseId,
        },
        orderBy: { version: 'desc' },
        select: { version: true },
      });
      if ((current?.version ?? 0) !== dto.base_version) versionConflict();
      try {
        const row = await tx.lms_prerequisite_graph_versions.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: org,
            course_id: courseId,
            version: dto.base_version + 1,
            edges: edges as unknown as Prisma.InputJsonValue,
            intent_id: dto.intent_id,
            request_digest: digest,
            created_by: actor.actorId,
            created_at: await lmsDatabaseNow(tx),
          },
        });
        return { graph_version: row.version, course_id: row.course_id };
      } catch (e) {
        if (
          e instanceof Prisma.PrismaClientKnownRequestError &&
          e.code === 'P2002'
        ) {
          versionConflict();
        }
        throw e;
      }
    });
  }
}
