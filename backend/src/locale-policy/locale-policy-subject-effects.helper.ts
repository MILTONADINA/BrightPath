import type { Prisma } from '@prisma/client';
import type {
  LocalePolicyCreateSubjectDto,
  LocalePolicySubjectDto,
  LocalePolicySupersedeSubjectDto,
} from './dto/locale-policy-subject.dto';
import {
  admittedVariant,
  schoolInstitutionType,
} from './locale-policy-level-structure.helper';
import { LocalePolicyRefusalException } from './locale-policy-request';
import {
  assertNoActiveDuplicate,
  closeActiveVersion,
  findSubjectVersion,
  normalisedName,
  subjectAudit,
  toSubjectDto,
} from './locale-policy-subject.helper';

type Tx = Prisma.TransactionClient;

export interface SubjectScope {
  tenantId: string;
  organizationId: string;
  actorId: string;
}

/** Effect of LOCALE_SUBJECT_CREATE: version 1 of a new subject identity. */
export async function createSubjectEffect(
  tx: Tx,
  scope: SubjectScope,
  dto: LocalePolicyCreateSubjectDto,
  codeNormalized: string,
): Promise<LocalePolicySubjectDto> {
  const type = await schoolInstitutionType(
    tx,
    scope.tenantId,
    scope.organizationId,
  );
  await admittedVariant(tx, dto.schema_variant_id, type);
  const nameNormalized = normalisedName(dto.name);
  await assertNoActiveDuplicate(
    tx,
    scope,
    codeNormalized,
    nameNormalized,
    null,
  );
  const row = await tx.academic_subject_versions.create({
    data: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      code: dto.code.normalize('NFC').trim(),
      code_normalized: codeNormalized,
      name: dto.name.normalize('NFC').trim(),
      name_normalized: nameNormalized,
      curriculum_version: dto.curriculum_version.trim(),
      schema_variant_id: dto.schema_variant_id,
      status: 'active',
      version_no: 1,
      created_by: scope.actorId,
    },
  });
  await subjectAudit(tx, scope, 'academic.subject.created', row);
  return toSubjectDto(row);
}

/**
 * Effect of LOCALE_SUBJECT_SUPERSEDE: version N is closed by compare-and-set and
 * kept; N+1 carries the same subject key and code, so every reference to N
 * still resolves (BP-ACADEMIC-SUBJECT-AC-001).
 */
export async function supersedeSubjectEffect(
  tx: Tx,
  scope: SubjectScope,
  id: string,
  dto: LocalePolicySupersedeSubjectDto,
): Promise<LocalePolicySubjectDto> {
  const prior = await findSubjectVersion(tx, scope, id);
  if (prior.status === 'archived')
    throw new LocalePolicyRefusalException('SUBJECT_ARCHIVED');
  const type = await schoolInstitutionType(
    tx,
    scope.tenantId,
    scope.organizationId,
  );
  await admittedVariant(tx, dto.schema_variant_id, type);
  const nameNormalized = normalisedName(dto.name);
  await assertNoActiveDuplicate(
    tx,
    scope,
    prior.code_normalized,
    nameNormalized,
    prior.subject_key,
  );
  await closeActiveVersion(tx, scope, id, dto.base_version_no, 'superseded');
  const row = await tx.academic_subject_versions.create({
    data: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      subject_key: prior.subject_key,
      code: prior.code,
      code_normalized: prior.code_normalized,
      name: dto.name.normalize('NFC').trim(),
      name_normalized: nameNormalized,
      curriculum_version: dto.curriculum_version.trim(),
      schema_variant_id: dto.schema_variant_id,
      status: 'active',
      version_no: prior.version_no + 1,
      prior_version_id: prior.id,
      created_by: scope.actorId,
    },
  });
  await subjectAudit(tx, scope, 'academic.subject.superseded', row);
  return toSubjectDto(row);
}

/** Effect of LOCALE_SUBJECT_ARCHIVE: a status change; the row and its references stay. */
export async function archiveSubjectEffect(
  tx: Tx,
  scope: SubjectScope,
  id: string,
  baseVersionNo: number,
): Promise<LocalePolicySubjectDto> {
  const prior = await findSubjectVersion(tx, scope, id);
  if (prior.status === 'archived')
    throw new LocalePolicyRefusalException('SUBJECT_ARCHIVED');
  await closeActiveVersion(tx, scope, id, baseVersionNo, 'archived');
  const row = await findSubjectVersion(tx, scope, id);
  await subjectAudit(tx, scope, 'academic.subject.archived', row);
  return toSubjectDto(row);
}
