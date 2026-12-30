import { AuditService } from '../audit/audit.service';
import { requireActorId } from '../common/require-actor-id';
import { GradesOwnershipService } from '../grades/grades-ownership.service';
import {
  assertGradeDraftEditable,
  assertGradeDraftsAuthorable,
} from '../grades/grades-write-authority.helper';
import {
  gradeRolesEffectiveAtTarget,
  loadGradeSectionOrganization,
} from '../grades/grades-write-organization.guard';
import { PrismaService } from '../prisma/prisma.service';
import { assertSyncGradeMutable } from './sync-upsert.helpers';

/**
 * A grade write arriving through sync (POST /sync/intents, /sync/intents/batch
 * and the legacy record routes) has no authority of its own: it is admitted by
 * exactly the helpers of the direct routes (feature 01 FR-004, "The platform
 * MUST save one authorized learner assessment grade draft with exact base and
 * provenance"; Write scope, "a role label or rank (`teacher`, `hod`,
 * `exam_officer`, `principal`) grants none").
 *
 *   every upsert   BP-GRADE-DRAFT-001 in the school of the assessment's subject
 *                  department, before any target read (POST /grades/upsert:
 *                  assertGradeDraftsAuthorable), then the teaching-assignment
 *                  narrowing of the canonical class/subject (assertCanImport)
 *   live update    additionally the grant on the existing grade
 *                  (PATCH /grades/:id: assertGradeDraftEditable) and its
 *                  author/department narrowing (assertCanMutate)
 *   tombstone      the grant for the STORED grade's assessment, then the sync
 *                  author narrowing by the roles held in the STORED grade's
 *                  school only (FR-032)
 *   delete         refused for everyone, as DELETE /grades/:id
 *                  (refuseGradeDelete in SyncDeleteAuthzService)
 *
 * Grants are read when the intent is replayed, never when it was captured, so
 * an intent recorded under a grant that has since been revoked is refused with
 * no effect. The principal is the verified session subject only; no payload
 * field names an actor, and an impersonated request is refused before this
 * runs (sync-impersonation.helper).
 */
export interface SyncGradeAuthority {
  assertDraftGrant(assessmentId: string): Promise<void>;
  assertCreatable(target: {
    class_section_id: string;
    subject_id: string;
  }): Promise<void>;
  assertUpdatable(existing: {
    id: string;
    deleted_at: Date | null;
    subject_id: string;
    entered_by: string | null;
    assessment_id: string;
    class_section_id: string;
    organization_id: string | null;
  }): Promise<void>;
}

export function syncGradeAuthority(
  prisma: PrismaService,
  audit: AuditService,
  tenantId: string,
  userId: string | undefined,
  roles: string[] | undefined,
): SyncGradeAuthority {
  const ownership = new GradesOwnershipService(prisma, audit);
  const principal = () => requireActorId(userId);
  return {
    assertDraftGrant: (assessmentId) =>
      assertGradeDraftsAuthorable(prisma, tenantId, principal(), [
        assessmentId,
      ]),
    assertCreatable: (target) =>
      ownership.assertCanImport(
        target.class_section_id,
        target.subject_id,
        tenantId,
        principal(),
        roles,
      ),
    async assertUpdatable(existing) {
      // A tombstone has no live row for the PATCH helpers to read. The checks
      // above were made on what the caller SENT; the stored row decides here.
      if (existing.deleted_at) {
        await assertGradeDraftsAuthorable(prisma, tenantId, principal(), [
          existing.assessment_id,
        ]);
        const effective = await gradeRolesEffectiveAtTarget(
          prisma,
          tenantId,
          principal(),
          roles ?? [],
          existing.organization_id ??
            (await loadGradeSectionOrganization(
              prisma,
              existing.class_section_id,
              tenantId,
            )),
        );
        return assertSyncGradeMutable(
          prisma,
          tenantId,
          existing.subject_id,
          existing.entered_by,
          principal(),
          effective,
        );
      }
      await assertGradeDraftEditable(
        prisma,
        tenantId,
        principal(),
        existing.id,
      );
      await ownership.assertCanMutate(
        existing.id,
        tenantId,
        principal(),
        roles,
      );
    },
  };
}
