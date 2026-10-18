import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import {
  GUARDIAN_LIST_SELECT,
  STUDENT_GUARDIANS_SELECT,
} from './guardians.selects';

/**
 * INV-TENANCY-003 — a school-scoped label MUST be a school-scoped figure.
 *
 * `GET /guardians` is documented as "List all guardians for an organization"
 * and accepts `organizationId`, but the service discarded that argument and
 * filtered on `tenant_id` alone. On a tenant holding more than one school that
 * returned every other school's guardian directory (names, emails, phones)
 * behind a school-scoped label.
 *
 * `guardians` has no `organization_id` column, so organization membership is
 * resolved the way the rest of the backend already resolves it — through
 * `student_guardians -> students.organization_id`
 * (see organization-detail.service.ts `studentScope`).
 *
 * When NO organization is supplied the request cannot be answered as a
 * school-scoped list on a multi-organization tenant, and the caller's own
 * organization is NOT derivable server-side (`profiles.school_id` is dropped in
 * the applied schema and `profiles` carries no organization_id). Rather than
 * invent a scope, this fails closed with an actionable 400 and leaves the
 * single-organization case — where `tenant_id` IS the organization scope —
 * working exactly as before.
 */

/** The subset of PrismaService this helper needs; keeps the unit test honest. */
export type GuardianScopePrisma = Pick<PrismaService, 'organizations'>;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface GuardianListScope {
  where: Prisma.guardiansWhereInput;
  select: Prisma.guardiansSelect;
}

/** Treat blank/whitespace query values as "no organization supplied". */
export function normalizeOrganizationId(
  organizationId?: string | null,
): string | undefined {
  const trimmed =
    typeof organizationId === 'string' ? organizationId.trim() : '';
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Resolve the where/select a guardian LIST must run under.
 *
 * @throws BadRequestException when the tenant holds several organizations and
 *   the caller supplied no scope (fail closed — never widen to the tenant).
 * @throws NotFoundException when the organization is not this tenant's. The
 *   same answer is given for an unknown id, so no cross-tenant existence leaks.
 */
export async function resolveGuardianListScope(
  prisma: GuardianScopePrisma,
  tenantId: string,
  organizationId?: string | null,
  actorScope?: ActorOrganizationScope,
): Promise<GuardianListScope> {
  let scopedOrganizationId = normalizeOrganizationId(organizationId);

  if (!actorScope) {
    throw new BadRequestException('Guardian organization scope is required');
  }

  // A single school-scoped capability row is an unambiguous server-observed
  // default. Never invent a school for a tenant-wide or multi-school actor.
  if (
    !scopedOrganizationId &&
    !actorScope.tenantWide &&
    actorScope.organizationIds.length === 1
  ) {
    scopedOrganizationId = actorScope.organizationIds[0];
  }

  if (!scopedOrganizationId) {
    const organizations = await prisma.organizations.count({
      where: { tenant_id: tenantId },
    });
    if (organizations > 1) {
      throw new BadRequestException({
        statusCode: 400,
        error: 'Bad Request',
        code: 'ORGANIZATION_SCOPE_REQUIRED',
        message:
          'This tenant has more than one organization. Supply organizationId ' +
          'to list that school’s guardians.',
      });
    }
    return { where: { tenant_id: tenantId }, select: guardianListSelect() };
  }

  if (!UUID_RE.test(scopedOrganizationId)) {
    throw new BadRequestException('organizationId must be a UUID');
  }

  if (!scopeCoversOrganization(actorScope, scopedOrganizationId)) {
    throw new NotFoundException('Organization not found');
  }

  const organization = await prisma.organizations.findFirst({
    where: { id: scopedOrganizationId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!organization) {
    throw new NotFoundException('Organization not found');
  }

  const studentScope: Prisma.studentsWhereInput = {
    tenant_id: tenantId,
    organization_id: scopedOrganizationId,
    deleted_at: null,
  };

  return {
    where: {
      tenant_id: tenantId,
      student_guardians: {
        some: { tenant_id: tenantId, students: studentScope },
      },
    },
    // The nested link list is scoped too: an organization-labelled row must not
    // carry links to another organization's students.
    select: guardianListSelect(studentScope),
  };
}

/** findAll projection; the nested student links honour the same scope. */
export function guardianListSelect(
  studentScope?: Prisma.studentsWhereInput,
): Prisma.guardiansSelect {
  return {
    ...GUARDIAN_LIST_SELECT,
    student_guardians: {
      ...STUDENT_GUARDIANS_SELECT,
      where: studentScope ? { students: studentScope } : undefined,
    },
    users: { select: { id: true, email: true } },
  };
}
