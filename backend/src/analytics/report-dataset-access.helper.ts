import { NotFoundException } from '@nestjs/common';
import { APP_ROLES, type AppRole } from '../auth/app-roles';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { AnalyticsAccessContext } from './analytics-access-scope.helper';

export const ATTENDANCE_REPORT_ROLES: readonly AppRole[] = [
  APP_ROLES.OWNER,
  APP_ROLES.ORG_ADMIN,
  APP_ROLES.ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.DEPUTY_PRINCIPAL,
  APP_ROLES.DEPUTY_ACADEMICS,
  APP_ROLES.DIRECTOR_OF_STUDIES,
  APP_ROLES.SENIOR_MASTER,
  APP_ROLES.VICE_CHANCELLOR,
  APP_ROLES.DEPUTY_VICE_CHANCELLOR,
  APP_ROLES.REGISTRAR,
  APP_ROLES.TVET_PRINCIPAL,
  APP_ROLES.TVET_DEPUTY,
  APP_ROLES.TVET_REGISTRAR,
];

export const CLASS_PERFORMANCE_REPORT_ROLES: readonly AppRole[] = [
  ...ATTENDANCE_REPORT_ROLES,
  APP_ROLES.EXAM_OFFICER,
  APP_ROLES.DEAN,
  APP_ROLES.ASSOCIATE_DEAN,
  APP_ROLES.DEPARTMENT_CHAIR,
  APP_ROLES.HOD,
  APP_ROLES.HOD_TVET,
  APP_ROLES.PROGRAM_COORDINATOR,
];

export interface AuthorizedReportSection {
  classId: string | null;
  organizationId: string;
}

/** Resolve section ownership under the JWT tenant, then enforce same-row scope. */
export async function resolveAuthorizedReportSection(
  prisma: PrismaService,
  context: AnalyticsAccessContext,
  classSectionId: string,
): Promise<AuthorizedReportSection> {
  const section = await prisma.class_sections.findFirst({
    where: { id: classSectionId, tenant_id: context.tenantId },
    select: {
      class_id: true,
      program_id: true,
      classes: { select: { tenant_id: true, organization_id: true } },
      programs: { select: { tenant_id: true, organization_id: true } },
    },
  });
  if (!section) throw new NotFoundException('Class section not found');

  const classOwner =
    section.classes?.tenant_id === context.tenantId
      ? section.classes.organization_id
      : null;
  const programOwner =
    section.programs?.tenant_id === context.tenantId
      ? section.programs.organization_id
      : null;
  if (
    (section.class_id && !classOwner) ||
    (section.program_id && !programOwner) ||
    (classOwner && programOwner && classOwner !== programOwner)
  ) {
    throw new NotFoundException('Class section ownership not found');
  }
  const organizationId = classOwner ?? programOwner;
  if (!organizationId) {
    throw new NotFoundException('Class section ownership not found');
  }
  assertScopeCoversOrganization(
    context.organizationScope,
    organizationId,
    'that class school',
  );
  return { classId: section.class_id, organizationId };
}
