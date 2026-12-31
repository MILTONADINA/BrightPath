import { NotFoundException } from '@nestjs/common';
import {
  EVERY_ROW_PAGE,
  everyRow,
} from '../../../departments/school-records/every-row.helper';
import { inForceRecords } from '../../../departments/school-records/school-record-in-force.helper';
import {
  organizationRecordScopeWhere,
  scopeCoversOrganization,
} from '../../../common/organization-scope.helper';
import type { PrismaService } from '../../../prisma/prisma.service';
import { staffSchoolScope } from '../institution-learner-scope.helper';

const FAMILY = 'developmental_milestone' as const;

/**
 * SR-006: which definitions of a tenant are governed by versions, and the
 * content of the version in force for each. A governed definition with none in
 * force is not offered; every other row stays as it was.
 */
export async function governedDefinitions(
  prisma: PrismaService,
  tenantId: string,
) {
  const versions = prisma.school_record_versions;
  const series = versions
    ? await everyRow('Governed milestone definitions', (after) =>
        versions.findMany({
          where: {
            id: after,
            tenant_id: tenantId,
            family: FAMILY,
            publication: { isNot: null },
          },
          select: { id: true, record_key: true },
          orderBy: { id: 'asc' },
          take: EVERY_ROW_PAGE,
        }),
      )
    : [];
  const ids = [...new Set(series.map((v) => v.record_key.toLowerCase()))];
  const records = ids.length
    ? await inForceRecords(prisma, { tenantId, family: FAMILY })
    : [];
  const current = new Map(
    // The table CHECK makes the required fields present for this family.
    records.map((row) => [
      row.record_key,
      {
        organization_id: row.organization_id,
        content: {
          domain: row.domain as string,
          milestone_name: row.milestone_name as string,
          description: row.description,
          age_range_months_min: row.age_range_months_min as number,
          age_range_months_max: row.age_range_months_max as number,
          indicators: row.indicators,
          sort_order: row.sort_order,
          is_active: !row.ends,
        },
      },
    ]),
  );
  return { ids, current };
}

/** The definition list: existing rows, then governed ones of my schools. */
export async function listMilestoneDefinitions(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  domain?: string,
) {
  const { ids, current } = await governedDefinitions(prisma, tenantId);
  // BM-148: both kinds stay inside the caller's schools.
  const scope = await staffSchoolScope(prisma, tenantId, userId);
  const existing = await prisma.developmental_milestones.findMany({
    where: {
      tenant_id: tenantId,
      domain: domain || undefined,
      ...(ids.length && { id: { notIn: ids } }),
      ...organizationRecordScopeWhere(scope),
    },
    orderBy: { age_range_months_min: 'asc' },
    take: 100,
  });
  if (current.size === 0) return existing;

  const visible = [...current]
    .filter(
      ([, d]) =>
        d.content.is_active &&
        (!domain || d.content.domain === domain) &&
        scopeCoversOrganization(scope, d.organization_id),
    )
    .map(([id]) => id);
  const anchors = await prisma.developmental_milestones.findMany({
    where: { tenant_id: tenantId, id: { in: visible } },
    take: visible.length,
  });
  const governed = anchors.map((row) => ({
    ...row,
    ...current.get(row.id)?.content,
  }));
  return [...existing, ...governed]
    .sort((a, b) => a.age_range_months_min - b.age_range_months_min)
    .slice(0, 100);
}

/** Recorded progress shows the wording in force, a retirement included. */
export async function withDefinitionsInForce<
  Progress extends { milestone_id: string; developmental_milestones?: object },
>(prisma: PrismaService, tenantId: string, progress: Progress[]) {
  const { current } = await governedDefinitions(prisma, tenantId);
  if (current.size === 0) return progress;
  return progress.map((row) => {
    const definition = current.get(row.milestone_id);
    return definition
      ? {
          ...row,
          developmental_milestones: {
            ...row.developmental_milestones,
            ...definition.content,
          },
        }
      : row;
  });
}

/**
 * The milestone must be the caller tenant's (Prisma bypasses RLS, and the
 * progress read's include would otherwise leak a foreign definition). SR-006:
 * progress against a governed definition also needs a version in force, not
 * retired, at the learner's own school. Every miss is a 404.
 */
export async function assertMilestoneRecordable(
  prisma: PrismaService,
  tenantId: string,
  milestoneId: string,
  studentId: string,
): Promise<void> {
  const milestone = await prisma.developmental_milestones.findFirst({
    where: { id: milestoneId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!milestone) throw new NotFoundException('Milestone not found');
  const { ids, current } = await governedDefinitions(prisma, tenantId);
  // The database matches a uuid in any letter case; compare its own form.
  const id = milestone.id.toLowerCase();
  if (!ids.includes(id)) return;
  const definition = current.get(id);
  const student = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  if (
    !definition?.content.is_active ||
    definition.organization_id !== student?.organization_id
  ) {
    throw new NotFoundException('Milestone not found');
  }
}
