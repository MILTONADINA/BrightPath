import type { Prisma, academic_programme_drafts } from '@prisma/client';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import {
  assertCodeFree,
  assertDepartmentInSchool,
  programmeInSchool,
  programmeRefusals,
  type ProgrammeScope,
} from './academic-programme.helper';

/** STRUCT-PROG-002: replay, compare-and-set on the base version, then append. */
export async function publishProgrammeInTransaction(
  tx: Prisma.TransactionClient,
  scope: ProgrammeScope,
  draft: academic_programme_drafts,
  userId: string,
  key: string,
) {
  const where = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  };
  const replay = await tx.academic_programme_versions.findFirst({
    where: { ...where, intent_id: key },
  });
  if (replay) {
    if (replay.draft_id !== draft.id || replay.published_by !== userId) {
      throw programmeRefusals.keyReused();
    }
    return versionOf(replay);
  }
  const published = await tx.academic_programme_versions.findFirst({
    where: { ...where, draft_id: draft.id },
  });
  if (published) throw programmeRefusals.alreadyPublished();
  const latest = await tx.academic_programme_versions.findFirst({
    where: { ...where, programme_id: draft.programme_id },
    orderBy: { version_no: 'desc' },
  });
  if ((latest?.version_no ?? 0) !== draft.base_version) {
    throw programmeRefusals.staleBase();
  }
  // Only the newest draft is published, and no author of a draft on this base.
  const onBase = {
    ...where,
    programme_id: draft.programme_id,
    base_version: draft.base_version,
  };
  const newer = await tx.academic_programme_drafts.findFirst({
    where: { ...onBase, created_at: { gt: draft.created_at } },
  });
  if (newer) throw programmeRefusals.staleBase();
  const own = await tx.academic_programme_drafts.findFirst({
    where: { ...onBase, drafted_by: userId },
  });
  if (own) throw programmeRefusals.selfPublish();
  await ensureProgrammeRecord(tx, scope, draft, latest === null);
  const row = await tx.academic_programme_versions.create({
    data: {
      ...where,
      programme_id: draft.programme_id,
      version_no: draft.base_version + 1,
      draft_id: draft.id,
      drafted_by: draft.drafted_by,
      published_by: userId,
      effective_from: draft.effective_from,
      intent_id: key,
    },
  });
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: scope.tenantId,
      user_id: userId,
      action: 'academic_programme.published',
      resource_type: 'academic_programme_version',
      resource_id: row.id,
      school_id: scope.organizationId,
      changes: {
        academic_program_id: row.programme_id,
        version: row.version_no,
      },
      status: 'success',
    },
  });
  return versionOf(row);
}

/**
 * A new programme gets its academic_programs row here, under the drafted id,
 * with every column written so no column default states a fact. An existing row
 * is never updated.
 */
async function ensureProgrammeRecord(
  tx: Prisma.TransactionClient,
  scope: ProgrammeScope,
  draft: academic_programme_drafts,
  first: boolean,
): Promise<void> {
  const record = await programmeInSchool(tx, scope, draft.programme_id);
  if (record) {
    if (
      record.code !== draft.code ||
      record.department_id !== draft.department_id
    ) {
      throw programmeRefusals.identityChange();
    }
    if (first && draft.effective_from > new Date()) {
      throw programmeRefusals.firstNotEffective();
    }
    return;
  }
  await assertDepartmentInSchool(tx, scope, draft.department_id);
  await assertCodeFree(tx, scope.tenantId, draft.code);
  await tx.academic_programs.create({
    data: {
      id: draft.programme_id,
      tenant_id: scope.tenantId,
      department_id: draft.department_id,
      code: draft.code,
      name: draft.name,
      program_type: draft.program_type,
      duration_years: draft.duration_years,
      total_credits: draft.total_credits,
      description: draft.description,
      requirements: draft.requirements,
      is_active: draft.is_offered,
      coordinator_id: null,
      accreditation_status: null,
      accreditation_body: null,
    },
  });
}

function versionOf(row: {
  id: string;
  programme_id: string;
  version_no: number;
  effective_from: Date;
}) {
  return {
    id: row.id,
    academic_program_id: row.programme_id,
    version_no: row.version_no,
    effective_from: row.effective_from.toISOString(),
  };
}
