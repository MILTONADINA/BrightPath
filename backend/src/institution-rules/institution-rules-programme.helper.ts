import { NotFoundException } from '@nestjs/common';
import type {
  Db,
  InstitutionRulesContext,
} from './institution-rules-scope.helper';

/**
 * Programme ownership checks. A programme id from another tenant or another
 * leaf answers 404 (never 403), so the response does not reveal existence.
 */

/** TVET/polytechnic programme (`programs`) owned by the acting leaf. */
export async function assertTvetProgrammeInLeaf(
  db: Db,
  ctx: InstitutionRulesContext,
  programmeId: string,
): Promise<void> {
  const programme = await db.programs.findFirst({
    where: {
      id: programmeId,
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
    },
    select: { id: true },
  });
  if (!programme) throw new NotFoundException('Programme not found');
}

/**
 * University programme (`academic_programs`). It has no organization_id of
 * its own, so the leaf predicate goes through department -> faculty, each of
 * which is tenant-predicated too. STRUCT-PROG-003: a programme whose published
 * versions are all still to take effect is not there yet; one with no
 * published version is read as before.
 */
export async function assertUniversityProgrammeInLeaf(
  db: Db,
  ctx: InstitutionRulesContext,
  programmeId: string,
  at: Date = new Date(),
): Promise<void> {
  const programme = await db.academic_programs.findFirst({
    where: {
      id: programmeId,
      tenant_id: ctx.tenantId,
      academic_departments: {
        tenant_id: ctx.tenantId,
        faculties: {
          tenant_id: ctx.tenantId,
          organization_id: ctx.organizationId,
        },
      },
    },
    select: { id: true },
  });
  if (!programme) throw new NotFoundException('Programme not found');
  const published = {
    tenant_id: ctx.tenantId,
    organization_id: ctx.organizationId,
    programme_id: programmeId,
  };
  const any = await db.academic_programme_versions.findFirst({
    where: published,
    select: { id: true },
  });
  if (!any) return;
  const inForce = await db.academic_programme_versions.findFirst({
    where: { ...published, effective_from: { lte: at } },
    select: { id: true },
  });
  if (!inForce) throw new NotFoundException('Programme not found');
}
