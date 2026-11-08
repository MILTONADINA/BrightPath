import { ForbiddenException } from '@nestjs/common';
import { expandRoleImplications, normalizeRole } from '../auth/app-roles';
import {
  resolveActorRoleRows,
  rolesEffectiveInOrganization,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

export interface GradeWriteTarget {
  enteredBy: string;
  subjectId: string | null;
  organizationId: string | null;
}

const PRIVILEGED_GRADE_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'owner',
  'exam_officer',
];

export function isPrivilegedGradeRole(roles?: readonly string[]): boolean {
  return (roles ?? []).some((role) => PRIVILEGED_GRADE_ROLES.includes(role));
}

export const organizationFromSection = (
  section:
    | {
        classes: { organization_id: string } | null;
        programs: { organization_id: string | null } | null;
      }
    | null
    | undefined,
) =>
  section?.classes?.organization_id ??
  section?.programs?.organization_id ??
  null;

/** Load the authoritative organization inherited by one persisted grade. */
export async function loadGradeWriteTarget(
  prisma: PrismaService,
  gradeId: string,
  tenantId: string,
): Promise<GradeWriteTarget | null> {
  const grade = await prisma.grades.findFirst({
    where: { deleted_at: null, id: gradeId, tenant_id: tenantId },
    select: {
      entered_by: true,
      subject_id: true,
      class_sections: {
        select: {
          classes: { select: { organization_id: true } },
          programs: { select: { organization_id: true } },
        },
      },
    },
  });
  return grade
    ? {
        enteredBy: grade.entered_by,
        subjectId: grade.subject_id,
        organizationId: organizationFromSection(grade.class_sections),
      }
    : null;
}

/** Resolve a grade DTO's canonical class_sections.id to its school. */
export async function loadGradeSectionOrganization(
  prisma: PrismaService,
  classSectionId: string,
  tenantId: string,
): Promise<string | null> {
  const section = await prisma.class_sections.findFirst({
    where: { id: classSectionId, tenant_id: tenantId },
    select: {
      classes: { select: { organization_id: true } },
      programs: { select: { organization_id: true } },
    },
  });
  if (!section) {
    throw new ForbiddenException('Grade class is not in the caller tenant');
  }
  return organizationFromSection(section);
}

/**
 * Keep the route-authorizing capability paired with the role row effective in
 * the target school. ADMIN@A plus TEACHER@B therefore yields only TEACHER on a
 * B target; the A row cannot donate a privileged bypass.
 */
export async function gradeRolesEffectiveAtTarget(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  requestedRoles: readonly string[],
  organizationId: string | null,
): Promise<string[]> {
  const requested = new Set(
    requestedRoles
      .map((role) => normalizeRole(role))
      .filter((role): role is NonNullable<typeof role> => role !== null),
  );
  const effective = new Set<string>();
  for (const raw of rolesEffectiveInOrganization(
    await resolveActorRoleRows(prisma, tenantId, userId),
    organizationId,
  )) {
    const role = normalizeRole(raw);
    if (!role) continue;
    for (const implied of expandRoleImplications([role])) {
      if (requested.has(implied)) effective.add(implied);
    }
  }
  if (!effective.size) {
    throw new ForbiddenException(
      'No role row authorizes this grade in its school',
    );
  }
  return [...effective];
}
