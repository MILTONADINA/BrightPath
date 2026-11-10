import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  ActorOrganizationScope,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';
import { LevelStructureVersionRef } from './academic-level-version.helper';
import { toIsoDateString } from './academic-version-intent.helper';

/** Authority already resolved by RolesGuard for the request. */
export interface AcademicLevelActor {
  tenantId: string;
  actorUserId: string;
  scope: ActorOrganizationScope;
}

export type StructureRow = {
  id: string;
  organization_id: string;
  institution_type: string;
  version: number;
  effective_from: Date;
  supersedes_id: string | null;
  is_legacy: boolean;
  created_at: Date;
};

export const STRUCTURE_SELECT = {
  id: true,
  organization_id: true,
  institution_type: true,
  version: true,
  effective_from: true,
  supersedes_id: true,
  is_legacy: true,
  created_at: true,
} as const;

/** Uniform not-found: a foreign school or structure is indistinguishable from none. */
export async function findScopedStructure(
  prisma: PrismaService,
  actor: AcademicLevelActor,
  id: string,
): Promise<StructureRow> {
  const row = await prisma.academic_level_structures.findFirst({
    where: { id, tenant_id: actor.tenantId },
    select: STRUCTURE_SELECT,
  });
  if (!row || !scopeCoversOrganization(actor.scope, row.organization_id)) {
    throw new NotFoundException('Level structure not found');
  }
  return row;
}

export async function assertSchoolVisible(
  prisma: PrismaService,
  actor: AcademicLevelActor,
  organizationId: string,
): Promise<void> {
  const school = scopeCoversOrganization(actor.scope, organizationId)
    ? await prisma.organizations.findFirst({
        where: { id: organizationId, tenant_id: actor.tenantId },
        select: { id: true },
      })
    : null;
  if (!school) throw new NotFoundException('School not found');
}

/** The newest version of one school, or null when the school has none. */
export function headOf(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
) {
  return prisma.academic_level_structures.findFirst({
    where: { tenant_id: tenantId, organization_id: organizationId },
    select: STRUCTURE_SELECT,
    orderBy: { version: 'desc' },
  });
}

/** Reads one version with its levels; `effective_to` is the next version's start. */
export async function viewStructure(
  prisma: PrismaService,
  actor: AcademicLevelActor,
  id: string,
) {
  const row = await findScopedStructure(prisma, actor, id);
  const [levels, next] = await Promise.all([
    prisma.academic_levels.findMany({
      where: { tenant_id: actor.tenantId, structure_id: id },
      select: { ordinal: true, code: true, name: true },
      orderBy: { ordinal: 'asc' },
    }),
    prisma.academic_level_structures.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: row.organization_id,
        version: row.version + 1,
      },
      select: { effective_from: true },
    }),
  ]);
  return {
    ...summary(row),
    effective_to: next ? toIsoDateString(next.effective_from) : null,
    levels,
  };
}

export function toRef(
  row: StructureRow,
  effectiveTo: string | null,
): LevelStructureVersionRef {
  return {
    id: row.id,
    organization_id: row.organization_id,
    institution_type:
      row.institution_type as LevelStructureVersionRef['institution_type'],
    version: row.version,
    effective_from: toIsoDateString(row.effective_from),
    effective_to: effectiveTo,
  };
}

export function summary(row: StructureRow) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    institution_type: row.institution_type,
    version: row.version,
    effective_from: toIsoDateString(row.effective_from),
    supersedes_id: row.supersedes_id,
    is_legacy: row.is_legacy,
    created_at: row.created_at,
  };
}
