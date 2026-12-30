import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  ActorOrganizationScope,
  ActorRoleRow,
} from '../common/organization-scope.helper';
import {
  roleRowsAuthorizingCapabilities,
  rolesEffectiveInOrganization,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';
import { expandRoleImplications, normalizeRole } from '../auth/app-roles';
import { LMS_FORUM_AUTHOR_ROLES } from './lms-access-roles';
import type { ForumState } from './lms-forum-lifecycle.helper';

/** The authenticated caller, resolved once per request from the JWT/role guard. */
export interface LmsForumActor {
  actorId: string;
  tenantId: string;
  roleScope: ActorOrganizationScope;
  roleRows: readonly ActorRoleRow[];
}

export interface LmsForumRow {
  id: string;
  tenant_id: string;
  organization_id: string | null;
  course_offering_id: string | null;
  class_id: string | null;
  title: string;
  description: string | null;
  lifecycle_state: ForumState;
  lifecycle_version: number;
  created_by: string;
  created_at: Date;
  create_effect_digest?: string | null;
}

export const FORUM_COLUMNS = Prisma.sql`id, tenant_id, organization_id,
  course_offering_id, class_id, title, description, lifecycle_state,
  lifecycle_version, created_by, created_at, create_effect_digest`;

export function forumLifecycleView(row: LmsForumRow) {
  return {
    id: row.id,
    organization_id: row.organization_id as string,
    course_offering_id: row.course_offering_id,
    class_id: row.class_id,
    title: row.title,
    description: row.description,
    lifecycle_state: row.lifecycle_state,
    lifecycle_version: row.lifecycle_version,
    created_by: row.created_by,
    created_at: row.created_at.toISOString(),
  };
}

/** Uniform not-found: never confirms that another school's record exists. */
export function forumNotFound(): never {
  throw new NotFoundException('Forum not found');
}

/** Route-authorizing roles effective in one school (empty when none apply). */
export function forumEffectiveRoles(
  actor: LmsForumActor,
  organizationId: string | null,
): string[] {
  const rows = roleRowsAuthorizingCapabilities(
    actor.roleRows,
    LMS_FORUM_AUTHOR_ROLES,
  );
  const normalized = rolesEffectiveInOrganization(rows, organizationId)
    .map((role) => normalizeRole(role))
    .filter((role): role is NonNullable<typeof role> => role !== null);
  return [...new Set(expandRoleImplications(normalized))];
}

/** 404 unless the caller holds a route role covering this exact school. */
export function requireForumSchool(
  actor: LmsForumActor,
  organizationId: string | null,
): string[] {
  if (
    !organizationId ||
    !scopeCoversOrganization(actor.roleScope, organizationId)
  ) {
    return forumNotFound();
  }
  const roles = forumEffectiveRoles(actor, organizationId);
  if (roles.length === 0) return forumNotFound();
  return roles;
}
