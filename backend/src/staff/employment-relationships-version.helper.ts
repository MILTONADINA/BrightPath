import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';
import {
  type EmploymentTx,
  loadScopedEmployment,
  replayOrRefuse,
  writeEmploymentAudit,
} from './employment-relationships.helper';
import {
  appendEmploymentVersion,
  assertEmploymentTerms,
  employmentPeriod,
  employmentVersionConflict,
} from './employment-relationships-terms.helper';
import type { EmploymentRelationshipsVersionDto } from './dto/employment-relationships.dto';

/** EmploymentRelationshipsTermsService.addVersion, run inside its serializable transaction. */
export async function appendVersionIn(
  tx: EmploymentTx,
  tenantId: string,
  scope: ActorOrganizationScope,
  employmentId: string,
  dto: EmploymentRelationshipsVersionDto,
  actorId: string,
) {
  const replay = await tx.hr_employment_versions.findFirst({
    where: {
      tenant_id: tenantId,
      intent_id: dto.intent_id,
      ...requiredOrganizationRecordScopeWhere(scope),
    },
  });
  if (replay) {
    return replayOrRefuse(
      replay,
      replay.employment_id === employmentId &&
        replay.version === dto.expected_version + 1,
    );
  }
  const employment = await loadScopedEmployment(
    tx,
    tenantId,
    scope,
    employmentId,
  );
  if (employment.current_version !== dto.expected_version) {
    throw employmentVersionConflict();
  }
  const period = employmentPeriod(dto.effective_from, dto.effective_to);
  await assertEmploymentTerms(tx, {
    tenantId,
    organizationId: employment.organization_id,
    staffId: employment.staff_id,
    period,
    proof: dto,
    excludeEmploymentId: employment.id,
  });
  const version = await appendEmploymentVersion(tx, {
    tenantId,
    employment,
    period,
    dto,
    actorId,
  });
  await writeEmploymentAudit(tx, {
    tenantId,
    organizationId: employment.organization_id,
    actorId,
    action: 'employment.version',
    resourceType: 'hr_employment',
    resourceId: employment.id,
    changes: {
      version: version.version,
      prior_version_id: employment.current_version_id,
    },
  });
  return version;
}
