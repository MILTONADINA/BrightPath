import { Prisma } from '@prisma/client';
import { UserRole } from '../auth/roles.decorator';
import {
  ActorRoleRow,
  ActorOrganizationScope,
  resolveActorCapabilityOrganizationScope,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

export const MISSING_TVET_ACTOR = '00000000-0000-0000-0000-000000000000';

export interface TvetOrganizationCaller {
  organizationScope: ActorOrganizationScope;
}

export interface TvetOrganizationRequest {
  authorizedRoleRows?: ActorRoleRow[];
}

export function tvetOrganizationCaller(
  request: TvetOrganizationRequest,
): TvetOrganizationCaller {
  return {
    // RolesGuard already filtered these rows to the route's declared
    // capabilities. Collapsing that exact set preserves the capability/school
    // pairing required by INV-TENANCY-002. Missing guard context fails closed.
    organizationScope: scopeFromRoleRows(request.authorizedRoleRows ?? []),
  };
}

export const TVET_UNIT_READ_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TVET_PRINCIPAL,
  UserRole.TVET_DEPUTY,
  UserRole.TVET_REGISTRAR,
  UserRole.HOD_TVET,
  UserRole.TEACHER,
  UserRole.INSTRUCTOR,
] as const;

export const TVET_UNIT_WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TVET_PRINCIPAL,
] as const;

export const TVET_ASSESSMENT_READ_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TEACHER,
  UserRole.INSTRUCTOR,
] as const;

export const TVET_ASSESSMENT_WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.TEACHER,
  UserRole.INSTRUCTOR,
] as const;

export const TVET_PROGRESS_READ_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TEACHER,
  UserRole.STUDENT,
] as const;

export async function resolveTvetOrganizationScope(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  capabilityRoles: readonly string[],
): Promise<ActorOrganizationScope> {
  return resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    capabilityRoles,
  );
}

export function programOrganizationWhere(
  scope: ActorOrganizationScope,
): Prisma.programsWhereInput {
  return scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
}

export function competencyUnitOrganizationWhere(
  scope: ActorOrganizationScope,
): Prisma.competency_unitsWhereInput {
  return scope.tenantWide
    ? {}
    : { programs: { organization_id: { in: scope.organizationIds } } };
}

export function competencyAssessmentOrganizationWhere(
  scope: ActorOrganizationScope,
): Prisma.competency_assessmentsWhereInput {
  return scope.tenantWide
    ? {}
    : {
        competency_units: {
          programs: { organization_id: { in: scope.organizationIds } },
        },
        students: { organization_id: { in: scope.organizationIds } },
      };
}

export function attachmentOrganizationWhere(
  scope: ActorOrganizationScope,
): Prisma.industry_attachmentsWhereInput {
  return scope.tenantWide
    ? {}
    : {
        students: { organization_id: { in: scope.organizationIds } },
        student_program_enrollments: {
          programs: { organization_id: { in: scope.organizationIds } },
        },
      };
}

export function logbookOrganizationWhere(
  scope: ActorOrganizationScope,
): Prisma.attachment_logbooksWhereInput {
  return scope.tenantWide
    ? {}
    : {
        industry_attachments: attachmentOrganizationWhere(scope),
      };
}

export function optionalLogbookOrganizationWhere(
  scope?: ActorOrganizationScope,
): Prisma.attachment_logbooksWhereInput {
  return scope ? logbookOrganizationWhere(scope) : {};
}

export function placementOrganizationWhere(
  scope: ActorOrganizationScope,
): Prisma.attachment_placementsWhereInput {
  return scope.tenantWide
    ? {}
    : { students: { organization_id: { in: scope.organizationIds } } };
}

export function optionalPlacementOrganizationWhere(
  caller?: TvetOrganizationCaller,
): Prisma.attachment_placementsWhereInput {
  return caller ? placementOrganizationWhere(caller.organizationScope) : {};
}

export function unitInstructorOrganizationWhere(
  scope: ActorOrganizationScope,
): Prisma.tvet_unit_instructor_assignmentsWhereInput {
  return scope.tenantWide
    ? {}
    : {
        competency_units: {
          programs: { organization_id: { in: scope.organizationIds } },
        },
        staff: { organization_id: { in: scope.organizationIds } },
      };
}
