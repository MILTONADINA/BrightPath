import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  type ActorOrganizationScope,
  type ActorRoleRow,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';
import { APP_ROLES, normalizeRole } from '../auth/app-roles';

/**
 * Governance, leadership, management and teaching roles may hold a tenant-wide
 * grant. Enumerated, not a rank band: a level comparison answers "senior
 * enough" (gate [37]), and a new role must be decided here explicitly rather
 * than inherit a grant by its number in ROLE_HIERARCHY.
 */
const TENANT_WIDE_ROLES: ReadonlySet<string> = new Set<string>([
  APP_ROLES.OWNER,
  APP_ROLES.SCHOOL_OWNER,
  APP_ROLES.ORG_ADMIN,
  APP_ROLES.VICE_CHANCELLOR,
  APP_ROLES.DEPUTY_VICE_CHANCELLOR,
  APP_ROLES.REGISTRAR,
  APP_ROLES.UNIVERSITY_BURSAR,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.DEPUTY_PRINCIPAL,
  APP_ROLES.DEPUTY_ACADEMICS,
  APP_ROLES.DIRECTOR_OF_STUDIES,
  APP_ROLES.SENIOR_MASTER,
  APP_ROLES.TVET_PRINCIPAL,
  APP_ROLES.TVET_DEPUTY,
  APP_ROLES.TVET_REGISTRAR,
  APP_ROLES.DEAN,
  APP_ROLES.ASSOCIATE_DEAN,
  APP_ROLES.DEPARTMENT_CHAIR,
  APP_ROLES.PROGRAM_COORDINATOR,
  APP_ROLES.HOD,
  APP_ROLES.HOD_TVET,
  APP_ROLES.GAMES_MASTER,
  APP_ROLES.DISCIPLINE_MASTER,
  APP_ROLES.INDUSTRIAL_LIAISON,
  APP_ROLES.ATTACHMENT_COORDINATOR,
  APP_ROLES.ADMIN,
  APP_ROLES.SCHOOL_ADMIN,
  APP_ROLES.BURSAR,
  APP_ROLES.FINANCE,
  APP_ROLES.EXAM_OFFICER,
  APP_ROLES.PROFESSOR,
  APP_ROLES.ASSOCIATE_PROFESSOR,
  APP_ROLES.SENIOR_LECTURER,
  APP_ROLES.LECTURER,
  APP_ROLES.ASSISTANT_LECTURER,
  APP_ROLES.TUTORIAL_ASSISTANT,
  APP_ROLES.ACADEMIC_ADVISOR,
  APP_ROLES.RESEARCH_ASSISTANT,
  APP_ROLES.CLASS_TEACHER,
  APP_ROLES.TEACHER,
  APP_ROLES.CHIEF_INSTRUCTOR,
  APP_ROLES.INSTRUCTOR,
  APP_ROLES.WORKSHOP_SUPERVISOR,
  APP_ROLES.TECHNICIAN,
]);

/**
 * INV-TENANCY-013 — the school-profile route is open to every authenticated
 * role, so its scope cannot be the aggregate of all role rows. A school-less
 * (`organization_id IS NULL`) row is tenant-wide ONLY when its role is a
 * governance / leadership / management / teaching role (allowlist). A learner,
 * parent, support-staff role (driver, cook, nurse, librarian...) or a role
 * string that does not normalize carries no tenant-wide authority. Rows bound
 * to a school always keep that school.
 */
export function schoolBasicRoleRows(
  rows: readonly ActorRoleRow[],
): ActorRoleRow[] {
  return rows.filter((row) => {
    if ((row.organization_id ?? null) !== null) return true;
    const role = normalizeRole(row.role);
    return role !== null && TENANT_WIDE_ROLES.has(role);
  });
}

export interface SchoolBasic {
  id: string;
  name: string;
  logo_url: string | null;
  code: string | null;
  type: string | null;
  motto: string | null;
  is_active: boolean;
  address: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  city: string | null;
  // Academic/System/Communication preferences (from the settings JSON) so the
  // portal SchoolSettings controls round-trip instead of resetting on reload.
  preferences: Record<string, unknown>;
}

/**
 * INV-TENANCY-013 — the school profile is read through the caller's own
 * school scope. The "school" is an `organizations` row (`profiles.school_id`
 * is the legacy alias for the canonical `organization_id`). The WHERE carries
 * tenant + id + the school ids the caller's role rows grant; a sibling school
 * or another tenant's school matches nothing (null, rendered 404 by the
 * controller). The id in the URL never widens scope. Branding (logo_url, motto)
 * lives in the org `settings` JSON, not as columns.
 */
export async function loadSchoolBasic(
  prisma: PrismaService,
  tenantId: string,
  schoolId: string,
  scope: ActorOrganizationScope,
): Promise<SchoolBasic | null> {
  const where: Prisma.organizationsWhereInput = {
    id: schoolId,
    tenant_id: tenantId,
    ...(scope.tenantWide
      ? {}
      : { AND: [requiredOrganizationRecordScopeWhere(scope, 'id')] }),
  };
  const org = await prisma.organizations.findFirst({
    where,
    select: {
      id: true,
      name: true,
      code: true,
      type: true,
      is_active: true,
      settings: true,
      address: true,
      phone: true,
      email: true,
      website: true,
      city: true,
    },
  });

  if (!org) {
    return null;
  }

  const settings = (org.settings as Record<string, unknown> | null) ?? {};
  const logoUrl =
    typeof settings.logo_url === 'string' ? settings.logo_url : null;
  const motto = typeof settings.motto === 'string' ? settings.motto : null;
  const preferences =
    settings.preferences && typeof settings.preferences === 'object'
      ? (settings.preferences as Record<string, unknown>)
      : {};

  return {
    id: org.id,
    name: org.name,
    logo_url: logoUrl,
    code: org.code ?? null,
    type: org.type ?? null,
    motto,
    is_active: org.is_active ?? true,
    address: org.address ?? null,
    phone: org.phone ?? null,
    email: org.email ?? null,
    website: org.website ?? null,
    city: org.city ?? null,
    preferences,
  };
}
