import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  type ActorRoleRow,
  roleRowsAuthorizingCapabilities,
  rolesEffectiveInOrganization,
} from '../common/organization-scope.helper';
import { expandRoleImplications, normalizeRole } from '../auth/app-roles';

/**
 * FR-001 / US-65.1: an assignment carries exactly one approved delivery anchor, either
 * one tertiary course offering or one K-12 class plus subject pair of one school.
 * course_id is never an anchor.
 */
export type LmsAssignmentAnchor =
  | { kind: 'course_offering'; course_offering_id: string }
  | { kind: 'class_subject'; class_id: string; subject_id: string };

export interface LmsAnchorInput {
  course_id?: string | null;
  course_offering_id?: string | null;
  class_id?: string | null;
  subject_id?: string | null;
}

export type LmsAnchorRefusal =
  | 'course_id_not_an_anchor'
  | 'no_anchor'
  | 'both_anchors'
  | 'incomplete_class_subject'
  | 'cross_school';

function refuse(reason: LmsAnchorRefusal): never {
  throw new DomainException(
    ErrorCode.ASSIGNMENT_ANCHOR_INVALID,
    'This assignment needs exactly one course offering, or one class and subject from your school.',
    { reason },
  );
}

/** Pure shape rule; throws ASSIGNMENT_ANCHOR_INVALID before any database read. */
export function parseLmsAssignmentAnchor(
  input: LmsAnchorInput,
): LmsAssignmentAnchor {
  if (input.course_id) refuse('course_id_not_an_anchor');
  const offering = input.course_offering_id ?? null;
  const klass = input.class_id ?? null;
  const subject = input.subject_id ?? null;
  if (offering && (klass || subject)) refuse('both_anchors');
  if (offering)
    return { kind: 'course_offering', course_offering_id: offering };
  if (!klass && !subject) refuse('no_anchor');
  if (!klass || !subject) refuse('incomplete_class_subject');
  return { kind: 'class_subject', class_id: klass, subject_id: subject };
}

export interface LmsAnchorScope {
  anchor: LmsAssignmentAnchor;
  /** Leaf school of the anchor; null for a tenant-wide course offering. */
  organizationId: string | null;
  effectiveRoles: string[];
}

/**
 * Re-derives tenant and school from the anchor rows (never from the body) and binds the
 * route-authorizing role rows to that school. A row in another tenant or a school the
 * caller holds no role in answers 404, so existence is never confirmed (never 403).
 */
export async function resolveLmsAssignmentAnchorScope(
  prisma: PrismaService,
  tenantId: string,
  anchor: LmsAssignmentAnchor,
  roleRows: readonly ActorRoleRow[],
  capabilityRoles: readonly string[],
): Promise<LmsAnchorScope> {
  const organizationId = await anchorOrganization(prisma, tenantId, anchor);
  const effectiveRoles = effectiveRolesInSchool(
    roleRows,
    capabilityRoles,
    organizationId,
  );
  if (effectiveRoles.length === 0) throw anchorNotFound();
  return { anchor, organizationId, effectiveRoles };
}

/** The route-authorizing roles that apply in one school (null: a tenant-wide target). */
export function effectiveRolesInSchool(
  roleRows: readonly ActorRoleRow[],
  capabilityRoles: readonly string[],
  organizationId: string | null,
): string[] {
  const routeRows = roleRowsAuthorizingCapabilities(roleRows, capabilityRoles);
  const normalized = rolesEffectiveInOrganization(routeRows, organizationId)
    .map((role) => normalizeRole(role))
    .filter((role): role is NonNullable<typeof role> => role !== null);
  return [...new Set(expandRoleImplications(normalized))];
}

function anchorNotFound(): NotFoundException {
  return new NotFoundException('Assignment anchor not found');
}

async function anchorOrganization(
  prisma: PrismaService,
  tenantId: string,
  anchor: LmsAssignmentAnchor,
): Promise<string | null> {
  if (anchor.kind === 'course_offering') {
    const offering = await prisma.course_offerings.findFirst({
      where: { id: anchor.course_offering_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!offering) throw anchorNotFound();
    return null;
  }
  const [klass, subject] = await Promise.all([
    prisma.classes.findFirst({
      where: { id: anchor.class_id, tenant_id: tenantId },
      select: { id: true, organization_id: true },
    }),
    prisma.subjects.findFirst({
      where: { id: anchor.subject_id, tenant_id: tenantId },
      select: { id: true, departments: { select: { organization_id: true } } },
    }),
  ]);
  if (!klass || !subject) throw anchorNotFound();
  const subjectOrganization = subject.departments?.organization_id ?? null;
  if (subjectOrganization && subjectOrganization !== klass.organization_id) {
    refuse('cross_school');
  }
  return klass.organization_id;
}
