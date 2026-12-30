/**
 * Feature 96 FR-017: the basis of a batch item that names no prerequisite
 * record. The learner's existing record counts only while the school's published
 * policy lists EXISTING_LEARNER_RECORD, and only for a learner who holds no open
 * membership in the cohort's academic year.
 */
import { randomUUID } from 'crypto';
import { writeAuditRow } from '../../audit/integrity/audit-dual-write.helper';
import { assertScopeCoversOrganization } from '../../common/organization-scope.helper';
import {
  duplicateActiveEnrolment,
  type EnrolmentTx,
  loadCurrentCohort,
  prerequisiteKindNotConfigured,
  prerequisiteNotConfigured,
} from '../../enrolment-create/enrolment-create-helper';
import { enrolmentGrantScope } from '../../enrolment-create/enrolment-grant-scope.helper';
import { EXISTING_LEARNER_RECORD_KIND } from '../../enrolment-create/enrolment-prerequisite-policy.helper';
import { writePrerequisiteRecord } from '../../enrolment-create/enrolment-prerequisite-write.helper';
import { openMembershipIds } from '../../enrolment-read/membership-exit.helper';

export interface ExistingRecordTarget {
  tenantId: string;
  organizationId: string;
  cohortVersionId: string;
  learnerId: string;
}

/** Authorizing a prerequisite is enrolment authority, not batch authority. */
export async function assertEnrolmentAuthority(
  tx: EnrolmentTx,
  tenantId: string,
  actorId: string,
  organizationId: string,
): Promise<void> {
  const scope = await enrolmentGrantScope(tx, tenantId, actorId);
  assertScopeCoversOrganization(scope, organizationId, 'the enrolment school');
}

/** Reads only; validation and commit both ask it, so a changed policy counts. */
export async function assertExistingRecordBasis(
  tx: EnrolmentTx,
  policy: { prerequisiteKinds: string[] } | null,
  target: ExistingRecordTarget,
): Promise<void> {
  if (!policy) throw prerequisiteNotConfigured();
  if (!policy.prerequisiteKinds.includes(EXISTING_LEARNER_RECORD_KIND))
    throw prerequisiteKindNotConfigured();
  const { tenantId, organizationId } = target;
  const cohort = await loadCurrentCohort(
    tx,
    tenantId,
    organizationId,
    target.cohortVersionId,
  );
  const calendar = await tx.academic_calendar_versions.findFirst({
    where: {
      id: cohort.calendar_version_id,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: { academic_year_id: true },
  });
  const open = await openMembershipIds(
    tx,
    { tenantId, organizationId },
    target.learnerId,
    calendar?.academic_year_id,
  );
  if (open.length > 0) throw duplicateActiveEnrolment();
}

/**
 * Writes the record inside the item's transaction and answers its id. A later
 * refusal of the membership rolls the record back with it.
 */
export async function authorizeExistingRecord(
  tx: EnrolmentTx,
  actorId: string,
  policy: { prerequisiteKinds: string[] } | null,
  target: ExistingRecordTarget,
): Promise<string> {
  await assertEnrolmentAuthority(
    tx,
    target.tenantId,
    actorId,
    target.organizationId,
  );
  await assertExistingRecordBasis(tx, policy, target);
  const record = await writePrerequisiteRecord(
    tx,
    (params) => writeAuditRow(tx, params),
    target.tenantId,
    actorId,
    {
      organization_id: target.organizationId,
      learner_id: target.learnerId,
      prerequisite_kind: EXISTING_LEARNER_RECORD_KIND,
      intent_id: randomUUID(),
    },
  );
  return record.id;
}
