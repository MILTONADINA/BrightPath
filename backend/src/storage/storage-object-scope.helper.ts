import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { organizationRecordScopeWhere } from '../common/organization-scope.helper';
import { FileCustodyState } from '../common/custody/file-custody-state';
import { requestRoleScope, requestTenantId } from '../common/request-identity';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * INV-AUTHZ-055 (SEC-014): the reservation branch of the storage proxy and
 * signed-URL minter resolves objects ONLY from confirmed, tenant- and
 * school-scoped upload reservations. Shared-resource references use the
 * equally scoped lookup in storage-reference.helper.ts.
 *
 * The caller names a reservation id; the bucket and the object key are read
 * from that row on the server and never taken from a path, bucket, header,
 * body or query. The caller's tenant comes from the authenticated principal
 * and the caller's schools from the role rows RolesGuard authorized for the
 * route (`request.organizationScope`). Prisma runs as service_role and
 * bypasses RLS, so the tenant AND school predicates below are the isolation.
 */

/** The one bucket reservation-backed objects are written to (files-upload). */
export const STORAGE_PROXY_BUCKET = 'uploads';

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

/** Confirmation is not read authority (API-FILE-AC-003, feature 26 FR-014). */
export async function assertStorageFileServable(
  prisma: Pick<PrismaService, 'file_records'>,
  caller: StorageCaller,
  path: string,
): Promise<void> {
  const record = await prisma.file_records.findFirst({
    where: {
      tenant_id: caller.tenantId,
      path,
      deleted_at: null,
      ...organizationRecordScopeWhere(caller.scope),
    },
    select: { lifecycle_state: true, custody_state: true, deleted_at: true },
  });
  if (
    !record ||
    record.deleted_at !== null ||
    record.lifecycle_state !== 'USABLE' ||
    !(
      record.custody_state === FileCustodyState.USABLE ||
      record.custody_state === FileCustodyState.ATTACHED
    )
  ) {
    throw new NotFoundException('Resource not found');
  }
}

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
 * unconfirmed or expired reservation is indistinguishable.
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
      expires_at: { gt: new Date() },
      ...reservationSchoolPredicate(caller.scope),
    },
    select: { path: true },
  });
  if (!row) {
    throw new NotFoundException('Resource not found');
  }
  assertTenantObjectKey(caller.tenantId, row.path);
  await assertStorageFileServable(prisma, caller, row.path);
  return { bucket: STORAGE_PROXY_BUCKET, path: row.path };
}
