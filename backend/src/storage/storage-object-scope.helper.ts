import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requestRoleScope, requestTenantId } from '../common/request-identity';
import type { PrismaService } from '../prisma/prisma.service';
import { PROMOTED_BUCKET } from '../files/file-object-store.port';
import { resolveStorageFileTarget } from './storage-file-read.helper';

/**
 * INV-AUTHZ-055 (SEC-014): the reservation branch of the storage proxy and
 * signed-URL minter resolves objects ONLY from confirmed, tenant- and
 * school-scoped upload reservations. Shared-resource references use the
 * equally scoped lookup in storage-reference.helper.ts.
 *
 * The caller names a reservation id; the bucket and object key are resolved
 * from the CURRENT file record, never taken from a path, bucket, header,
 * body or query. The caller's tenant comes from the authenticated principal
 * and the caller's schools from the role rows RolesGuard authorized for the
 * route (`request.organizationScope`). Prisma runs as service_role and
 * bypasses RLS, so the tenant AND school predicates below are the isolation.
 */

/** Only promoted immutable objects are readable; uploads is staging only. */
export const STORAGE_PROXY_BUCKET = PROMOTED_BUCKET;

/** Who is asking: the authenticated tenant plus the route-authorized schools. */
export interface StorageCaller {
  tenantId: string;
  userId?: string;
  scope: ActorOrganizationScope;
}

/** The server-derived address of one reservation-backed object. */
export interface ScopedStorageObject {
  bucket: string;
  path: string;
}

/** The request facts the storage routes read; set by SupabaseGuard + RolesGuard. */
export interface StorageScopedRequest {
  user?: { sub?: string | null; tenant_id?: string | null };
  organizationScope?: ActorOrganizationScope;
}

export type StorageObjectReader = Pick<
  PrismaService,
  'file_upload_intents' | 'file_records'
>;

/** Tenant from the principal, schools from the authorized role rows; nothing else. */
export function storageCallerFromRequest(
  req: StorageScopedRequest,
): StorageCaller {
  return {
    tenantId: requestTenantId(req),
    scope: requestRoleScope(req),
    ...(req.user?.sub ? { userId: req.user.sub } : {}),
  };
}

/** A caller whose authorizing rows name no school and no tenant-wide grant has no object authority. */
export function assertCallerHoldsSchool(scope: ActorOrganizationScope): void {
  if (!scope.tenantWide && scope.organizationIds.length === 0) {
    throw new ForbiddenException(
      'No school scope authorizes this storage read',
    );
  }
}

/**
 * School predicate for a reservation read. A tenant-wide grant covers every
 * school; otherwise only the caller's schools, plus tenant-wide content
 * (`organization_id IS NULL`, INV-TENANCY-002 record semantics).
 */
export function reservationSchoolPredicate(
  scope: ActorOrganizationScope,
): Prisma.file_upload_intentsWhereInput {
  if (scope.tenantWide) return {};
  return {
    OR: [
      { organization_id: { in: [...scope.organizationIds] } },
      { organization_id: null },
    ],
  };
}

const UNSAFE_KEY_SEGMENT = new Set(['', '.', '..']);

/**
 * Refuse any stored key that could address an object outside the caller's
 * tenant prefix: an absolute key, a backslash, a percent-encoded byte (an
 * encoded `.`/`/` normalizes at the provider), an empty, `.` or `..` segment,
 * or a key that is not under `${tenantId}/`. A refusal looks like an absent
 * object and never echoes the key.
 */
export function assertTenantObjectKey(tenantId: string, path: string): void {
  const segments = path.split('/');
  if (
    !tenantId ||
    !path.startsWith(`${tenantId}/`) ||
    path.includes('\\') ||
    path.includes('%') ||
    segments.some((segment) => UNSAFE_KEY_SEGMENT.has(segment))
  ) {
    throw new NotFoundException('Resource not found');
  }
}

/**
 * Resolve the object behind `reservationId` for `caller`, or 404. Only a
 * CONFIRMED reservation (consumed_at set) of the caller's tenant whose school
 * the caller holds qualifies; an unknown, foreign-tenant, other-school,
 * or unconfirmed reservation is indistinguishable. Expiry bounds uploads,
 * not persistent reads of a confirmed, currently servable file.
 */
export async function resolveScopedStorageObject(
  prisma: StorageObjectReader,
  caller: StorageCaller,
  reservationId: string,
): Promise<ScopedStorageObject> {
  assertCallerHoldsSchool(caller.scope);
  const row = await prisma.file_upload_intents.findFirst({
    where: {
      id: reservationId,
      tenant_id: caller.tenantId,
      consumed_at: { not: null },

      ...reservationSchoolPredicate(caller.scope),
    },
    select: { path: true },
  });
  if (!row) {
    throw new NotFoundException('Resource not found');
  }
  assertTenantObjectKey(caller.tenantId, row.path);
  return resolveStorageFileTarget(prisma, caller, row.path);
}
