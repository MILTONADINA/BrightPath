import { ConflictException, ForbiddenException } from '@nestjs/common';
import { canTransition } from './alumni-contribution-model-rules.helper';
import type { CorrectInKindDto } from './dto/alumni-contribution-custody.dto';
import {
  appendContributionTransition,
  rethrowUniqueRace,
} from './alumni-contribution-engagement-write.helper';
import {
  assertCustodyRelationship,
  auditRefusal,
  loadInKindFamily,
  type CustodyContext,
  type CustodyDeps,
} from './alumni-contribution-custody.helper';

/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL - in-kind acceptance correction (FR-008, US-44.4).
 *
 * A correction appends a NEW acceptance version that points at the version it
 * corrects and carries the actual custody outcome and a reason. It keeps the
 * valuation policy cited by the original (provenance is retained), never edits
 * the original row, and moves the family to CORRECTED by compare-and-swap.
 */

export async function correctInKindAcceptance(
  deps: CustodyDeps,
  ctx: CustodyContext,
  familyId: string,
  body: CorrectInKindDto,
) {
  const family = await loadInKindFamily(
    deps.prisma,
    ctx.tenantId,
    ctx.scope,
    familyId,
  );

  const replay = await deps.prisma.in_kind_acceptance_versions.findFirst({
    where: { tenant_id: ctx.tenantId, intent_id: body.intent_id },
    select: {
      id: true,
      version_no: true,
      contribution_family_id: true,
      custody_outcome: true,
      corrects_version_no: true,
    },
  });
  if (replay) {
    if (replay.contribution_family_id !== familyId) {
      throw new ConflictException({ code: 'intent_replay_mismatch' });
    }
    return correctionView(familyId, replay);
  }

  if (!canTransition('in_kind', family.state, 'CORRECTED')) {
    await auditRefusal(
      deps,
      ctx,
      'contribution.correct',
      'contribution_state_conflict',
    );
    throw new ConflictException({ code: 'contribution_state_conflict' });
  }
  if (!ctx.actorUserId) {
    throw new ForbiddenException('An authenticated actor is required');
  }
  await assertCustodyRelationship(
    deps,
    ctx,
    'contribution.correct',
    body.relationship_version_id,
    family.alumni_id,
  );

  const latest = await deps.prisma.in_kind_acceptance_versions.findFirst({
    where: {
      tenant_id: ctx.tenantId,
      organization_id: family.leaf_organization_id,
      contribution_family_id: familyId,
    },
    orderBy: { version_no: 'desc' },
    select: { version_no: true, valuation_policy_version_id: true },
  });
  if (!latest) {
    await auditRefusal(
      deps,
      ctx,
      'contribution.correct',
      'contribution_state_conflict',
    );
    throw new ConflictException({ code: 'contribution_state_conflict' });
  }
  if (
    body.expected_version !== undefined &&
    body.expected_version !== latest.version_no
  ) {
    throw new ConflictException({ code: 'contribution_version_conflict' });
  }

  const now = new Date();
  const actorUserId = ctx.actorUserId;
  const created = await deps.prisma
    .$transaction(async (tx) => {
      // CAS on the exact state that was checked, so the transition's from_state
      // is the state actually left (ACCEPTED, CUSTODY_CONFIRMED or CORRECTED).
      const moved = await tx.alumni_contribution_families.updateMany({
        where: {
          id: familyId,
          tenant_id: ctx.tenantId,
          leaf_organization_id: family.leaf_organization_id,
          state: family.state,
        },
        data: { state: 'CORRECTED' },
      });
      if (moved.count !== 1) {
        throw new ConflictException({ code: 'contribution_state_conflict' });
      }
      await appendContributionTransition(tx, {
        tenantId: ctx.tenantId,
        organizationId: family.leaf_organization_id,
        familyId,
        fromState: family.state,
        toState: 'CORRECTED',
        actorId: actorUserId,
        intentId: body.intent_id,
        requestDigest: null,
        reason: body.reason,
        relationshipVersionId: body.relationship_version_id,
      });
      const row = await tx.in_kind_acceptance_versions.create({
        data: {
          tenant_id: ctx.tenantId,
          organization_id: family.leaf_organization_id,
          contribution_family_id: familyId,
          version_no: latest.version_no + 1,
          // Provenance: the correction cites the policy the original acceptance cited.
          valuation_policy_version_id: latest.valuation_policy_version_id,
          accepted_by_user_id: ctx.actorUserId,
          custody_outcome: body.custody_outcome,
          intent_id: body.intent_id,
          accepted_at: now,
          corrects_version_no: latest.version_no,
          correction_reason: body.reason,
        },
        select: {
          id: true,
          version_no: true,
          custody_outcome: true,
          corrects_version_no: true,
        },
      });
      await deps.audit.logAwait(
        {
          tenantId: ctx.tenantId,
          userId: ctx.actorUserId,
          action: 'UPDATE',
          resourceType: 'alumni_contribution_family',
          resourceId: familyId,
        },
        { tx },
      );
      return row;
    })
    .catch(rethrowUniqueRace);
  return correctionView(familyId, created);
}

function correctionView(
  familyId: string,
  row: {
    id: string;
    version_no: number;
    custody_outcome: string;
    corrects_version_no: number | null;
  },
) {
  return {
    id: familyId,
    acceptance_id: row.id,
    acceptance_version: row.version_no,
    corrects_version: row.corrects_version_no,
    state: 'CORRECTED' as const,
    custody_outcome: row.custody_outcome,
  };
}
