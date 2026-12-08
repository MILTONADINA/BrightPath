import { NotFoundException } from '@nestjs/common';
import {
  FileCustodyState,
  isServable,
} from '../common/custody/file-custody-state';
import { organizationRecordScopeWhere } from '../common/organization-scope.helper';
import { signedReadTarget } from '../files/files-download.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  assertTenantObjectKey,
  type ScopedStorageObject,
  type StorageCaller,
} from './storage-object-scope.helper';

/** API-FILE-AC-003 / FR-014: confirmation is not CURRENT read authority. */
export async function assertStorageFileServable(
  prisma: Pick<PrismaService, 'file_records'>,
  caller: StorageCaller,
  path: string,
  organizationId?: string | null,
) {
  const record = await prisma.file_records.findFirst({
    where: {
      tenant_id: caller.tenantId,
      path,
      deleted_at: null,
      ...organizationRecordScopeWhere(caller.scope),
      ...(organizationId !== undefined
        ? { organization_id: organizationId }
        : {}),
    },
    select: {
      lifecycle_state: true,
      custody_state: true,
      deleted_at: true,
      promoted_object_ref: true,
      promoted_digest: true,
      verified_digest: true,
      promoted_path: true,
    },
  });
  if (
    !record ||
    record.deleted_at !== null ||
    record.lifecycle_state !== 'USABLE' ||
    !isServable(record.custody_state as FileCustodyState)
  ) {
    throw new NotFoundException('Resource not found');
  }
  return record;
}

/** Same promoted immutable target as FilesService.getFile, never staging. */
export async function resolveStorageFileTarget(
  prisma: Pick<PrismaService, 'file_records'>,
  caller: StorageCaller,
  path: string,
  organizationId?: string | null,
): Promise<ScopedStorageObject> {
  const record = await assertStorageFileServable(
    prisma,
    caller,
    path,
    organizationId,
  );
  const target = signedReadTarget(record);
  if (!target) throw new NotFoundException('Resource not found');
  assertTenantObjectKey(caller.tenantId, target.path);
  return target;
}
