import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import {
  draftOf,
  insertPolicyVersion,
  loadPolicyVersions,
} from './assessment-policy-persistence.helper';
import { publishOrSupersedePolicy } from './assessment-policy-versions.helper';
import {
  toPolicyVersionDto,
  writeAcademicAudit,
} from './academic-structure.helper';
import {
  authoredIntentOf,
  currentPolicyDto,
  throwIfStaleOrRefused,
  throwStalePolicy,
} from './academic-stale-refusal.helper';
import type {
  AssessmentPolicyVersionDto,
  SupersedeAssessmentPolicyDto,
} from './dto/academic-structure.dto';

/**
 * BP-ASSESSMENT-POLICY-001 (FR-001): the supersession body, run under the school row lock
 * and the effect intent of the caller. The current version is closed and a new one is
 * inserted; the prior version is never edited beyond its effective end.
 */
export async function supersedeCurrentPolicy(
  tx: Prisma.TransactionClient,
  actorId: string,
  id: string,
  dto: SupersedeAssessmentPolicyDto,
  tenantId: string,
  organizationId: string,
): Promise<AssessmentPolicyVersionDto> {
  const versions = await loadPolicyVersions(tx, tenantId, organizationId);
  const current = versions.find((v) => v.effective_to === null);
  // FR-005: a stale refusal retains the authored intent and the current policy version,
  // read on this transaction under the school row lock. Nothing is written.
  const authored = authoredIntentOf('ASSESSMENT_POLICY_SUPERSEDE', id, dto);
  const readCurrent = () => currentPolicyDto(tx, tenantId, organizationId);
  // Only the current version can be superseded; a stale target is a stale base.
  if (!current || current.id !== id) {
    return throwStalePolicy('STALE_BASE_VERSION', authored, readCurrent);
  }
  const next = await throwIfStaleOrRefused(
    publishOrSupersedePolicy(
      versions,
      draftOf(dto),
      randomUUID(),
      dto.base_version,
    ),
    authored,
    { policy: readCurrent },
  );
  const closed = next.find((v) => v.id === current.id);
  if (!closed?.effective_to)
    return throwStalePolicy('POLICY_STALE', authored, readCurrent);
  await tx.assessment_policy_versions.update({
    where: {
      id: current.id,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    data: {
      effective_to: new Date(`${closed.effective_to}T00:00:00.000Z`),
    },
  });
  const created = next[next.length - 1];
  const row = await insertPolicyVersion(
    tx,
    actorId,
    tenantId,
    organizationId,
    created,
    dto,
  );
  await writeAcademicAudit(
    tx,
    tenantId,
    actorId,
    'ASSESSMENT_POLICY_SUPERSEDED',
    'assessment_policy_version',
    row.id,
    {
      organization_id: organizationId,
      version: created.version,
      superseded_version: current.version,
    },
    'academic.assessment_policy.supersede',
  );
  return toPolicyVersionDto({
    ...row,
    organization_id: organizationId,
  });
}
