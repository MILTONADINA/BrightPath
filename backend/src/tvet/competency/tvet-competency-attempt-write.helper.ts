import type { Prisma } from '@prisma/client';
import type { TvetCompetencyRecordOutcomeDto } from '../dto/tvet-competency-versions.dto';
import type { TvetAttemptOpening } from './tvet-competency-attempt-policy';
import {
  TVET_ATTEMPT_SELECT,
  TVET_OUTCOME_SELECT,
  stripTvetDigest,
} from './tvet-competency-attempts.helper';
import { writeTvetCompetencyAudit } from './tvet-competency-audit.helper';
import {
  tvetCompetencyJson,
  type TvetCompetencySchool,
} from './tvet-competency-scope';

/** Inserts one stable-identity attempt with its policy snapshot and audit. */
export async function insertTvetAttempt(
  tx: Prisma.TransactionClient,
  school: TvetCompetencySchool,
  userId: string,
  input: {
    studentId: string;
    unitVersionId: string;
    ruleVersionId: string;
    opening: TvetAttemptOpening;
    staffId: string;
    intentId: string;
    digest: string;
  },
) {
  const row = await tx.competency_attempts.create({
    data: {
      tenant_id: school.tenantId,
      organization_id: school.organizationId,
      student_id: input.studentId,
      unit_version_id: input.unitVersionId,
      rule_version_id: input.ruleVersionId,
      attempt_no: input.opening.attemptNo,
      policy_snapshot: tvetCompetencyJson(input.opening.snapshot),
      support_offered: input.opening.supportOffered,
      appeal_state: 'none',
      opened_by: input.staffId,
      intent_id: input.intentId,
      request_digest: input.digest,
    },
    select: TVET_ATTEMPT_SELECT,
  });
  await writeTvetCompetencyAudit(
    tx,
    school,
    userId,
    'tvet.competency.attempt.open',
    'competency_attempts',
    row.id,
    {
      unit_version_id: input.unitVersionId,
      rule_version_id: input.ruleVersionId,
      attempt_no: row.attempt_no,
    },
  );
  return row;
}

/** Inserts one immutable component outcome and its audit row. */
export async function insertTvetOutcome(
  tx: Prisma.TransactionClient,
  school: TvetCompetencySchool,
  userId: string,
  input: {
    attemptId: string;
    studentId: string;
    unitVersionId: string;
    ruleVersionId: string;
    staffId: string;
    accommodationId: string | null;
    dto: TvetCompetencyRecordOutcomeDto;
    digest: string;
  },
) {
  const { dto } = input;
  const row = await tx.competency_component_outcomes.create({
    data: {
      tenant_id: school.tenantId,
      organization_id: school.organizationId,
      attempt_id: input.attemptId,
      student_id: input.studentId,
      unit_version_id: input.unitVersionId,
      rule_version_id: input.ruleVersionId,
      component_key: dto.component_key,
      value: dto.value,
      assessor_staff_id: input.staffId,
      evidence_form: dto.evidence_form,
      evidence_refs: tvetCompetencyJson(dto.evidence_refs),
      accommodation_id: input.accommodationId,
      intent_id: dto.intent_id,
      request_digest: input.digest,
    },
    select: TVET_OUTCOME_SELECT,
  });
  await writeTvetCompetencyAudit(
    tx,
    school,
    userId,
    'tvet.competency.outcome.record',
    'competency_component_outcomes',
    row.id,
    {
      attempt_id: input.attemptId,
      component_key: dto.component_key,
      rule_version_id: input.ruleVersionId,
    },
  );
  return stripTvetDigest(row);
}
