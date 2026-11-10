import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import {
  draftOf,
  insertPolicyVersion,
  loadPolicyVersions,
} from './assessment-policy-persistence.helper';
import { publishOrSupersedePolicy } from './assessment-policy-versions.helper';
import {
  AcademicStructureRefusalException,
  throwIfRefused,
  toPolicyVersionDto,
  writeAcademicAudit,
} from './academic-structure.helper';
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
  // Only the current version can be superseded; a stale target is a stale base.
  if (!current || current.id !== id) {
    throw new AcademicStructureRefusalException('STALE_BASE_VERSION');
  }
  const next = throwIfRefused(
    publishOrSupersedePolicy(
      versions,
      draftOf(dto),
      randomUUID(),
      dto.base_version,
    ),
  );
  const closed = next.find((v) => v.id === current.id);
  if (!closed?.effective_to)
    throw new AcademicStructureRefusalException('POLICY_STALE');
  await tx.assessment_policy_versions.update({
    where: { id: current.id },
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
  );
  return toPolicyVersionDto({
    ...row,
    organization_id: organizationId,
  });
}
