import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { canonicalPersonId } from '../auth/canonical-ids.helper';
import { lockSchoolGrants } from '../auth/role-grants/role-grant-rules.helper';
import { LMS_DISCUSSION_CAPABILITY } from '../common/capabilities/lms-discussion.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import { lmsDatabaseNow } from './lms-database-clock.helper';
import type { LmsUnlockingOverrideDto } from './dto/lms-discussion-unlocking.dto';
import { LmsDiscussionCapabilityService } from './lms-discussion-capability.service';
import {
  type LmsDiscussionActor,
  assertLmsSchoolInScope,
  lmsRequestDigest,
} from './lms-discussion-unlocking.helper';
import { assertLmsSeparateModerator } from './lms-discussion-policy.helper';
import {
  assertLmsCourseModules,
  lmsModuleInvalid,
  lmsUnlockingIntentConflict,
} from './lms-unlocking-modules.helper';

/**
 * Accessible override path (FR-014, US-67.6). An override never edits
 * history: it appends a reasoned record naming the corrected graph version
 * (prerequisite) or completion-evidence version (completion) and the record it
 * supersedes. The named version must exist for the course, school and learner.
 * The school lock is the one the completion writer holds, so the database
 * time read under it orders this record against every revocation (FR-014.a).
 */
@Injectable()
export class LmsUnlockingOverrideService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly capability: LmsDiscussionCapabilityService,
  ) {}

  async override(
    actor: LmsDiscussionActor,
    courseId: string,
    input: LmsUnlockingOverrideDto,
  ) {
    // One spelling before any comparison, digest, query or write (feature-30 FR-034).
    const dto = input.learner_id
      ? { ...input, learner_id: canonicalPersonId(input.learner_id) }
      : input;
    const org = assertLmsSchoolInScope(actor, dto.organization_id);
    // Nobody waives their own completion.
    if (dto.kind === 'completion' && dto.learner_id) {
      assertLmsSeparateModerator(
        canonicalPersonId(actor.actorId),
        dto.learner_id,
      );
    }
    const digest = lmsRequestDigest('override', { courseId, ...dto });
    return this.prisma.$transaction(async (tx) => {
      await lockSchoolGrants(tx, actor.tenantId, org);
      const held = await this.capability.has(
        actor.tenantId,
        org,
        actor.actorId,
        LMS_DISCUSSION_CAPABILITY.OVERRIDE,
      );
      if (held !== true) {
        new Logger('LmsUnlockingOverride').warn('override_refused authority');
        throw new ForbiddenException(
          'The discussion capability for this operation is required.',
        );
      }
      const prior = await tx.lms_unlock_overrides.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
      });
      if (prior) {
        if (prior.request_digest !== digest) lmsUnlockingIntentConflict();
        return { override_id: prior.id, supersedes_id: prior.supersedes_id };
      }
      await assertLmsCourseModules(
        tx,
        actor.tenantId,
        courseId,
        new Set([dto.module_id]),
      );
      const scope = {
        tenant_id: actor.tenantId,
        organization_id: org,
        course_id: courseId,
      };
      if (dto.kind === 'prerequisite') {
        if (dto.learner_id) lmsModuleInvalid();
        const graph = await tx.lms_prerequisite_graph_versions.findFirst({
          where: { ...scope, version: dto.corrected_version },
          select: { id: true },
        });
        if (!graph) lmsModuleInvalid();
      } else {
        if (!dto.learner_id) lmsModuleInvalid();
        const evidence = await tx.lms_completion_evidence.findFirst({
          where: {
            ...scope,
            module_id: dto.module_id,
            learner_id: dto.learner_id,
            evidence_version: dto.corrected_version,
          },
          select: { id: true },
        });
        if (!evidence) lmsModuleInvalid();
      }
      const previous = await tx.lms_unlock_overrides.findFirst({
        where: {
          ...scope,
          module_id: dto.module_id,
          kind: dto.kind,
          learner_id: dto.learner_id ?? null,
        },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        select: { id: true },
      });
      const row = await tx.lms_unlock_overrides.create({
        data: {
          ...scope,
          module_id: dto.module_id,
          learner_id: dto.learner_id ?? null,
          kind: dto.kind,
          corrected_version: dto.corrected_version,
          reason: dto.reason,
          actor_id: actor.actorId,
          supersedes_id: previous?.id ?? null,
          intent_id: dto.intent_id,
          request_digest: digest,
          created_at: await lmsDatabaseNow(tx),
        },
      });
      return { override_id: row.id, supersedes_id: row.supersedes_id };
    });
  }
}
