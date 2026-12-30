import type { Prisma } from '@prisma/client';
import { checkSupersede } from '../common/graph-locale-policy-policy-helper';
import type {
  LocalePolicyCreateLevelStructureDto,
  LocalePolicyLevelStructureDto,
  LocalePolicySupersedeLevelStructureDto,
} from './dto/locale-policy-level-structure.dto';
import { writeLocalePolicyAudit } from './locale-policy-audit.helper';
import {
  assertNotAfterToday,
  deriveGradeLevels,
} from './locale-policy-derived-rows.helper';
import {
  admittedVariant,
  insertStructureVersion,
  isoDate,
  schoolInstitutionType,
  toStructureDto,
} from './locale-policy-level-structure.helper';
import {
  localePolicyNotFound,
  LocalePolicyRefusalException,
  throwIfRefused,
} from './locale-policy-request';
import type { LevelInput } from '../common/graph-locale-policy-policy-helper';

type Tx = Prisma.TransactionClient;

export interface StructureScope {
  tenantId: string;
  organizationId: string;
  actorId: string;
}

/** Effect of LOCALE_LEVEL_STRUCTURE_CREATE, run inside its intent and transaction. */
export async function createStructureEffect(
  tx: Tx,
  scope: StructureScope,
  dto: LocalePolicyCreateLevelStructureDto,
  input: { levels: LevelInput[]; effectiveFrom: string },
): Promise<LocalePolicyLevelStructureDto> {
  const institutionType = await schoolInstitutionType(
    tx,
    scope.tenantId,
    scope.organizationId,
  );
  await admittedVariant(tx, dto.schema_variant_id, institutionType);
  const existing = await tx.academic_level_structures.count({
    where: { tenant_id: scope.tenantId, organization_id: scope.organizationId },
  });
  if (existing > 0) throw new LocalePolicyRefusalException('STRUCTURE_EXISTS');
  await assertNotAfterToday(tx, scope.tenantId, input.effectiveFrom);
  const row = await insertStructureVersion(tx, {
    tenantId: scope.tenantId,
    organizationId: scope.organizationId,
    institutionType,
    variantId: dto.schema_variant_id,
    versionNo: 1,
    effectiveFrom: input.effectiveFrom,
    priorVersionId: null,
    actorId: scope.actorId,
    levels: input.levels,
  });
  await deriveGradeLevels(tx, scope, input.levels);
  await writeLocalePolicyAudit(tx, {
    tenantId: scope.tenantId,
    organizationId: scope.organizationId,
    actorId: scope.actorId,
    event: 'academic.level.created',
    resourceType: 'academic_level_structure',
    resourceId: row.id,
    changes: { version_no: 1, schema_variant_id: dto.schema_variant_id },
  });
  return toStructureDto(row);
}

/**
 * Effect of LOCALE_LEVEL_STRUCTURE_SUPERSEDE: compare-and-set close of the
 * current version, then version N+1 pointing back. The prior version and its
 * levels are never rewritten, so memberships and labels that reference them
 * keep resolving to the version in force then.
 */
export async function supersedeStructureEffect(
  tx: Tx,
  scope: StructureScope,
  id: string,
  dto: LocalePolicySupersedeLevelStructureDto,
  input: { levels: LevelInput[]; effectiveFrom: string },
): Promise<LocalePolicyLevelStructureDto> {
  const where = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  };
  const current = await tx.academic_level_structures.findFirst({
    where: { id, ...where },
  });
  if (!current) throw localePolicyNotFound();
  const institutionType = await schoolInstitutionType(
    tx,
    scope.tenantId,
    scope.organizationId,
  );
  await admittedVariant(tx, dto.schema_variant_id, institutionType);
  const { nextVersionNo } = throwIfRefused(
    checkSupersede(
      { ...current, effective_from: isoDate(current.effective_from) as string },
      dto.base_version_no,
      input.effectiveFrom,
    ),
  );
  await assertNotAfterToday(tx, scope.tenantId, input.effectiveFrom);
  const closed = await tx.academic_level_structures.updateMany({
    where: { id, ...where, status: 'current', version_no: dto.base_version_no },
    data: {
      status: 'superseded',
      effective_to: new Date(`${input.effectiveFrom}T00:00:00.000Z`),
    },
  });
  if (closed.count !== 1)
    throw new LocalePolicyRefusalException('STALE_BASE_VERSION');
  const row = await insertStructureVersion(tx, {
    tenantId: scope.tenantId,
    organizationId: scope.organizationId,
    institutionType,
    variantId: dto.schema_variant_id,
    versionNo: nextVersionNo,
    effectiveFrom: input.effectiveFrom,
    priorVersionId: id,
    actorId: scope.actorId,
    levels: input.levels,
  });
  await deriveGradeLevels(tx, scope, input.levels);
  await writeLocalePolicyAudit(tx, {
    tenantId: scope.tenantId,
    organizationId: scope.organizationId,
    actorId: scope.actorId,
    event: 'academic.level.superseded',
    resourceType: 'academic_level_structure',
    resourceId: row.id,
    changes: { version_no: nextVersionNo, prior_version_id: id },
  });
  return toStructureDto(row);
}
