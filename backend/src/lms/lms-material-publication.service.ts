import { Injectable } from '@nestjs/common';
import {
  nextPublicationTransition,
  type PublicationAction,
  type PublicationState,
} from '../common/graph-lms-content-policy-helper';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  LMS_MATERIAL_AUTHOR_ROLES,
  LMS_MATERIAL_REVIEW_ROLES,
} from './lms-access-roles';
import {
  authorizeLmsMaterialTarget,
  lmsMaterialIdentityWhere,
} from './lms-material-authorization.helper';
import { loadLmsContentPolicy } from './lms-content-config.helper';
import { lmsRefusalToException } from './lms-content-refusal.helper';
import {
  intentReusedWithDifferentRequest,
  isIntentReplay,
  recordPublicationVersion,
} from './lms-material-publication-record.helper';
import { currentStaffAuthorityVersion } from './lms-staff-authority.helper';
import type {
  LmsMaterialPublicationOutcomeDto,
  LmsMaterialTransitionDto,
} from './dto/lms-material-transition.dto';

export interface LmsTransitionActor {
  tenantId: string;
  userId: string;
  roleRows: readonly ActorRoleRow[];
}

const STATE_FOR_ACTION: Record<PublicationAction, PublicationState> = {
  review: 'reviewed',
  publish: 'published',
  withdraw: 'withdrawn',
};

/**
 * FR-009 / US-66.5: review, publish and withdraw are separate immutable
 * transitions. Each is a compare-and-set on the base version, appends its version
 * row and audit fact in ONE transaction, and re-checks the uploader's CURRENT staff
 * authority before a draft can advance. The audience is not stored here: reads
 * derive it per request from current relationships.
 */
@Injectable()
export class LmsMaterialPublicationService {
  constructor(private readonly prisma: PrismaService) {}

  async transition(
    actor: LmsTransitionActor,
    materialId: string,
    action: PublicationAction,
    dto: LmsMaterialTransitionDto,
  ): Promise<LmsMaterialPublicationOutcomeDto> {
    const material = await authorizeLmsMaterialTarget(this.prisma, {
      materialId,
      tenantId: actor.tenantId,
      userId: actor.userId,
      authorizedRoleRows: actor.roleRows,
      requireOwner: action !== 'review',
      capabilityRoles:
        action === 'review'
          ? LMS_MATERIAL_REVIEW_ROLES
          : LMS_MATERIAL_AUTHOR_ROLES,
    });
    const policy = await loadLmsContentPolicy(
      this.prisma,
      actor.tenantId,
      material.organization_id,
    );
    if (!policy) throw lmsRefusalToException('POLICY_NOT_CONFIGURED');
    const [uploaderNow, actorNow] = await Promise.all([
      currentStaffAuthorityVersion(
        this.prisma,
        actor.tenantId,
        material.uploaded_by,
        material.organization_id,
      ),
      currentStaffAuthorityVersion(
        this.prisma,
        actor.tenantId,
        actor.userId,
        material.organization_id,
      ),
    ]);
    const verdict = nextPublicationTransition({
      current_state: material.publication_state as PublicationState,
      current_version_no: material.publication_version_no,
      base_version_no: dto.base_version,
      action,
      actor_id: actor.userId,
      uploaded_by: material.uploaded_by,
      review_separation_required: policy.review_separation_required,
      uploader_authority_current:
        uploaderNow !== null &&
        uploaderNow === material.uploader_assignment_version,
    });
    if (!verdict.ok) throw lmsRefusalToException(verdict.refusal);
    if (!actorNow)
      throw lmsRefusalToException('PUBLICATION_STAFF_AUTHORITY_STALE');
    const target = STATE_FOR_ACTION[action];
    try {
      await this.prisma.$transaction(async (tx) => {
        const changed = await tx.course_materials.updateMany({
          where: {
            ...lmsMaterialIdentityWhere(material),
            publication_state: material.publication_state,
            publication_version_no: material.publication_version_no,
          },
          data: {
            publication_state: target,
            publication_version_no: verdict.value.version_no,
            // Legacy readers only; the enabled path reads publication_state.
            visibility: target === 'published' ? 'students_only' : 'draft',
            updated_at: new Date(),
          },
        });
        if (changed.count !== 1) {
          throw lmsRefusalToException('PUBLICATION_BASE_VERSION_STALE');
        }
        await recordPublicationVersion(tx, {
          material,
          state: target,
          versionNo: verdict.value.version_no,
          baseVersionNo: material.publication_version_no,
          actorId: actor.userId,
          authorityVersion: actorNow,
          reason: dto.reason ?? action,
          intentId: dto.intent_id,
        });
      });
    } catch (error) {
      if (!isIntentReplay(error)) throw error;
      return this.replay(actor.tenantId, materialId, target, dto, actor.userId);
    }
    return {
      id: material.id,
      state: target,
      version_no: verdict.value.version_no,
    };
  }

  /** A reused intent returns the original outcome only for the identical request. */
  private async replay(
    tenantId: string,
    materialId: string,
    target: PublicationState,
    dto: LmsMaterialTransitionDto,
    userId: string,
  ): Promise<LmsMaterialPublicationOutcomeDto> {
    const prior = await this.prisma.lms_material_publication_versions.findFirst(
      {
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      },
    );
    if (
      !prior ||
      prior.material_id !== materialId ||
      prior.state !== target ||
      prior.actor_id !== userId ||
      prior.base_version_no !== dto.base_version
    ) {
      throw intentReusedWithDifferentRequest();
    }
    return { id: materialId, state: prior.state, version_no: prior.version_no };
  }
}
