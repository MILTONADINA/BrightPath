import { createHash } from 'node:crypto';
import { Logger, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { operationalSchoolWhere } from '../common/operational-school-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';

/**
 * features/feature-62 FR-015 / US-62.6 (BP-BLUEPRINT-0502-001).
 *
 * Every tertiary record read or mutation predicates tenant, school leaf,
 * resource and operation explicitly. Prisma connects as service_role and
 * BYPASSES RLS, so these predicates are the only isolation on this path.
 *
 * Rules applied here:
 *  - The school predicate is ALWAYS a concrete `organization_id IN (...)` list.
 *    A legacy tenant-wide role row (organization_id IS NULL) is expanded to the
 *    tenant's current operational leaves; it is never an empty `{}` wildcard.
 *  - Only operational school leaves count (ADR-006): a group root, an inactive
 *    organization or one without its `schools` profile is never an operational
 *    scope, even when the caller holds a role row on it.
 *  - A record outside the resolved leaves answers 404 (foreign ids never leak
 *    existence), and the denial is logged with the operation, a denial class
 *    and a hashed reference only.
 */

/** Operation vocabulary the tertiary predicates are resolved for. */
export type TertiaryOperation =
  | 'faculty.read'
  | 'faculty.write'
  | 'department.read'
  | 'department.write'
  | 'course.read'
  | 'faculty_version.create'
  | 'faculty_version.publish'
  | 'faculty_version.read'
  | 'department_version.create'
  | 'department_version.publish'
  | 'department_version.read'
  | 'appointment.record'
  | 'appointment.end'
  | 'appointment.read'
  | 'registration_preparation.write'
  | 'registration_preparation.read';

export type TertiaryDenialClass =
  | 'leaf_out_of_scope'
  | 'resource_out_of_scope'
  | 'no_operational_leaf'
  | 'leaf_set_unbounded';

/** The exact tenant + leaf + operation a tertiary statement runs under. */
export interface TertiaryLeafScope {
  readonly tenantId: string;
  readonly organizationId: string;
  readonly actorId: string;
  readonly operation: TertiaryOperation;
}

/** Feature 62 scale: a group tenant holds at most 50 leaves. */
export const TERTIARY_MAX_LEAVES = 50;

const logger = new Logger('TertiaryScope');

export function hashTertiaryReference(reference: string): string {
  return createHash('sha256').update(reference).digest('hex').slice(0, 16);
}

/** Denial log: operation, class and hashed reference; no ids or payloads. */
export function logTertiaryDenial(
  operation: TertiaryOperation,
  denialClass: TertiaryDenialClass,
  reference: string,
): void {
  logger.warn(
    JSON.stringify({
      event: 'leaf_scope_denied',
      operation,
      denial_class: denialClass,
      ref: hashTertiaryReference(reference),
    }),
  );
}

/**
 * The concrete operational leaves the caller may act in for `operation`.
 * Fails closed: an empty list means no tertiary row is reachable.
 */
export async function resolveTertiaryLeafIds(
  prisma: Pick<PrismaService, 'organizations'>,
  context: UniversityAuthorizationContext,
  operation: TertiaryOperation,
): Promise<string[]> {
  const { tenantId, organizationScope } = context;
  if (!organizationScope.tenantWide && !organizationScope.organizationIds.length)
    return [];
  const where: Prisma.organizationsWhereInput = {
    ...operationalSchoolWhere(tenantId),
    ...(organizationScope.tenantWide
      ? {}
      : { id: { in: [...organizationScope.organizationIds] } }),
  };
  const leaves = await prisma.organizations.findMany({
    where,
    select: { id: true },
    orderBy: { id: 'asc' },
    take: TERTIARY_MAX_LEAVES + 1,
  });
  if (leaves.length > TERTIARY_MAX_LEAVES) {
    logTertiaryDenial(operation, 'leaf_set_unbounded', tenantId);
    return [];
  }
  return leaves.map((leaf) => leaf.id);
}

/** `{ organization_id: { in: [...] } }` — never `{}`. */
export async function tertiaryOrganizationWhere(
  prisma: Pick<PrismaService, 'organizations'>,
  context: UniversityAuthorizationContext,
  operation: TertiaryOperation,
  column = 'organization_id',
): Promise<Record<string, { in: string[] }>> {
  const ids = await resolveTertiaryLeafIds(prisma, context, operation);
  return { [column]: { in: ids } };
}

/** Bind one exact leaf for a write or a single-resource read, or 404. */
export async function requireTertiaryLeaf(
  prisma: Pick<PrismaService, 'organizations'>,
  context: UniversityAuthorizationContext,
  organizationId: string,
  operation: TertiaryOperation,
): Promise<TertiaryLeafScope> {
  const ids = await resolveTertiaryLeafIds(prisma, context, operation);
  if (!ids.includes(organizationId)) {
    logTertiaryDenial(operation, 'leaf_out_of_scope', organizationId);
    throw new NotFoundException('School not found');
  }
  return Object.freeze({
    tenantId: context.tenantId,
    organizationId,
    actorId: context.userId,
    operation,
  });
}

/** Record-level predicate for a leaf-owned row (tenant + leaf + resource). */
export function tertiaryResourceWhere(
  scope: TertiaryLeafScope,
  id: string,
): { id: string; tenant_id: string; organization_id: string } {
  return {
    id,
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  };
}

/** A resource the predicates did not reach: log and answer 404. */
export function tertiaryResourceNotFound(
  operation: TertiaryOperation,
  reference: string,
  message = 'Record not found',
): NotFoundException {
  logTertiaryDenial(operation, 'resource_out_of_scope', reference);
  return new NotFoundException(message);
}

/**
 * Records that carry no leaf column of their own (course_offerings, courses)
 * cannot be predicated by school. They are served only when the tenant has
 * exactly ONE operational leaf and the caller is scoped to it, so the tenant
 * predicate is provably the leaf predicate. Otherwise the read is denied.
 */
export async function tenantIsSingleCoveredLeaf(
  prisma: Pick<PrismaService, 'organizations'>,
  context: UniversityAuthorizationContext,
  operation: TertiaryOperation,
): Promise<boolean> {
  const tenantLeaves = await prisma.organizations.findMany({
    where: operationalSchoolWhere(context.tenantId),
    select: { id: true },
    take: 2,
  });
  if (tenantLeaves.length !== 1) {
    logTertiaryDenial(operation, 'no_operational_leaf', context.tenantId);
    return false;
  }
  const covered = await resolveTertiaryLeafIds(prisma, context, operation);
  if (!covered.includes(tenantLeaves[0].id)) {
    logTertiaryDenial(operation, 'leaf_out_of_scope', tenantLeaves[0].id);
    return false;
  }
  return true;
}
