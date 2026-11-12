import type { Prisma } from '@prisma/client';
import { writeTvetCompetencyAudit } from './tvet-competency-audit.helper';
import {
  tvetCompetencyJson,
  type TvetCompetencySchool,
} from './tvet-competency-scope';
import type {
  TvetUnitVersionDraft,
  TvetUnitVersionPlan,
} from './tvet-competency-unit-version';
import { TVET_UNIT_VERSION_SELECT } from './tvet-competency-units.helper';

/** Inserts one immutable unit version and its audit row in the same tx. */
export async function insertTvetUnitVersion(
  tx: Prisma.TransactionClient,
  school: TvetCompetencySchool,
  userId: string,
  input: {
    unitKey: string;
    draft: TvetUnitVersionDraft;
    plan: TvetUnitVersionPlan;
    ruleVersionId: string;
    staffId: string;
    intentId: string;
    digest: string;
  },
) {
  const { draft, plan } = input;
  const row = await tx.competency_unit_versions.create({
    data: {
      tenant_id: school.tenantId,
      organization_id: school.organizationId,
      unit_key: input.unitKey,
      version_no: plan.versionNo,
      state: 'draft',
      learning_outcomes: tvetCompetencyJson(draft.learningOutcomes),
      required_evidence: tvetCompetencyJson(draft.requiredEvidence),
      components: tvetCompetencyJson(draft.components),
      ...(draft.hours ? { hours: tvetCompetencyJson(draft.hours) } : {}),
      provenance: tvetCompetencyJson(draft.provenance),
      rule_version_id: input.ruleVersionId,
      base_version: draft.baseVersion,
      supersedes: plan.supersedes,
      created_by: input.staffId,
      intent_id: input.intentId,
      request_digest: input.digest,
    },
    select: TVET_UNIT_VERSION_SELECT,
  });
  await writeTvetCompetencyAudit(
    tx,
    school,
    userId,
    'tvet.competency.unit_version.create',
    'competency_unit_versions',
    row.id,
    {
      unit_key: input.unitKey,
      version_no: row.version_no,
      rule_version_id: input.ruleVersionId,
      supersedes: plan.supersedes,
    },
  );
  return row;
}
