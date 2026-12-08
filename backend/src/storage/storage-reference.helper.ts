import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { assertResourceReadable } from '../library/library-resource-access.helper';
import type { StorageReadDto } from './dto/storage-read.dto';
import {
  assertCallerHoldsSchool,
  assertStorageFileServable,
  assertTenantObjectKey,
  reservationSchoolPredicate,
  resolveScopedStorageObject,
  STORAGE_PROXY_BUCKET,
  type ScopedStorageObject,
  type StorageCaller,
} from './storage-object-scope.helper';

/** Resolve references only; no request address ever reaches a storage provider. */
export async function resolveStorageReference(
  prisma: PrismaService,
  caller: StorageCaller,
  reference: StorageReadDto | string,
): Promise<ScopedStorageObject> {
  const dto =
    typeof reference === 'string' ? { reservationId: reference } : reference;
  if (
    dto.bucket !== undefined ||
    dto.path !== undefined ||
    Boolean(dto.reservationId) === Boolean(dto.sharedResourceId) ||
    (dto.reservationId &&
      ((dto.fileIndex !== undefined && dto.fileIndex !== 0) ||
        dto.purpose === 'view'))
  ) {
    throw new BadRequestException('Invalid storage reference');
  }
  if (dto.reservationId)
    return resolveScopedStorageObject(prisma, caller, dto.reservationId);
  assertCallerHoldsSchool(caller.scope);
  const row = await prisma.shared_resources.findFirst({
    where: {
      id: dto.sharedResourceId,
      tenant_id: caller.tenantId,
      deleted_at: null,
      ...(caller.scope.tenantWide
        ? {}
        : {
            OR: [
              { organization_id: { in: [...caller.scope.organizationIds] } },
              { organization_id: null },
            ],
          }),
    },
    select: {
      id: true,
      organization_id: true,
      content: true,
      is_published: true,
    },
  });
  if (!row) throw new NotFoundException('Resource not found');
  // Preserve the library's draft/grant rules as well as the storage school boundary.
  if (!row.is_published) {
    if (!caller.userId) throw new NotFoundException('Resource not found');
    try {
      await assertResourceReadable(prisma, {
        tenantId: caller.tenantId,
        userId: caller.userId,
        resourceId: row.id,
        now: new Date(),
      });
    } catch (error) {
      // The library's 404 wording must not reveal a draft's existence here.
      if (error instanceof NotFoundException)
        throw new NotFoundException('Resource not found');
      throw error;
    }
  }
  const content = row.content;
  const paths =
    content && typeof content === 'object' && !Array.isArray(content)
      ? content.file_paths
      : undefined;
  const index = dto.fileIndex ?? 0;
  const path =
    Array.isArray(paths) && Number.isInteger(index) && index >= 0
      ? paths[index]
      : undefined;
  if (typeof path !== 'string')
    throw new NotFoundException('Resource not found');
  assertTenantObjectKey(caller.tenantId, path);
  // content.file_paths is client-writable: it is only a lookup hint, not
  // ownership evidence. Bind to the server-issued uploads reservation and
  // require BOTH the resource's school and the caller's authorized schools.
  // Legacy shared-resources bucket objects have no such record: refuse them.
  const object = await prisma.file_upload_intents.findFirst({
    where: {
      path,
      tenant_id: caller.tenantId,
      organization_id: row.organization_id,
      consumed_at: { not: null },
      expires_at: { gt: new Date() },
      ...reservationSchoolPredicate(caller.scope),
    },
    select: { path: true },
  });
  if (!object) throw new NotFoundException('Resource not found');
  assertTenantObjectKey(caller.tenantId, object.path);
  await assertStorageFileServable(prisma, caller, object.path);
  return { bucket: STORAGE_PROXY_BUCKET, path: object.path };
}
