import { Logger, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { FileCategory } from '../files/dto';
import {
  createWithBoundFile,
  FileBinding,
  FileBindingType,
  FileReconciler,
} from '../files/file-binding.helper';
import {
  resolveEvidenceLinks,
  SignEvidenceDownload,
  uploadsObjectKey,
} from '../files/file-evidence-links.helper';
import {
  planEvidenceRemoval,
  type EvidenceRemoval,
} from '../files/file-evidence-removal.helper';
import { FileIngestState } from '../files/file-ingest-state';
import {
  type MaterialStorageClient,
  removeMaterialStorageObject,
} from './lms-material-object-delete.helper';

/**
 * INV-STORAGE-006 for course materials. The file is the caller's own
 * canonical `document` upload, named by opaque id; it is bound to exactly one
 * material inside the transaction that creates the material, reads never
 * return the stored key, the download capability is minted only through the
 * authorized route, and deletes never purge bytes another record owns.
 */

export const materialBinding = (materialId: string): FileBinding => ({
  entityType: FileBindingType.COURSE_MATERIAL,
  entityId: materialId,
});

/**
 * The retired multipart writer's shape: `{tenant}/lms-materials/{uuid}-name`.
 * It never named the material, so a legacy key is tenant-shaped only.
 */
export const materialLegacyPrefix = (tenantId: string) =>
  `${tenantId}/lms-materials/`;

const MATERIAL_BYTES_KEPT_MARKER = 'MATERIAL_BYTES_KEPT';

type MaterialCreateData = Omit<
  Prisma.course_materialsUncheckedCreateInput,
  'file_url'
>;

/**
 * Create a course material, binding the caller's usable upload when one is
 * named. The bind runs in the create transaction, so a file bound to another
 * material rolls this row back; a replayed create (lost response) returns the
 * material this upload is already bound to instead of a second row.
 */
export async function createMaterialWithFile(
  prisma: PrismaService,
  scan: FileReconciler,
  input: {
    tenantId: string;
    userId: string;
    fileId?: string;
    data: MaterialCreateData;
  },
) {
  if (!input.fileId) {
    return prisma.course_materials.create({
      data: { ...input.data, file_url: null },
    });
  }
  return createWithBoundFile(prisma, scan, {
    req: {
      fileId: input.fileId,
      tenantId: input.tenantId,
      callerId: input.userId,
      category: FileCategory.DOCUMENT,
    },
    entityType: FileBindingType.COURSE_MATERIAL,
    findReplay: (materialId) =>
      prisma.course_materials.findFirst({
        where: {
          id: materialId,
          tenant_id: input.tenantId,
          uploaded_by: input.userId,
        },
      }),
    create: (tx, file) =>
      tx.course_materials.create({
        data: {
          ...input.data,
          file_url: file.path,
          file_size_bytes: file.size_bytes,
        },
      }),
  });
}

/** The material columns a file projection, download or delete needs. */
export interface MaterialFileRow {
  id: string;
  tenant_id: string;
  title: string;
  file_url: string | null;
  external_url: string | null;
  uploaded_by: string;
}

/**
 * What a material read may say about its file: whether a stored object exists
 * (download it through GET /lms/materials/:id/download) — never the stored
 * key. A foreign absolute URL that legacy clients put in `file_url` was never
 * uploaded evidence: it is surfaced as the hyperlink it is.
 */
export function materialFileFields(
  row: Pick<MaterialFileRow, 'file_url' | 'external_url'>,
): { file_url: null; has_file: boolean; external_url: string | null } {
  const stored = row.file_url?.trim() ? row.file_url : null;
  const key = uploadsObjectKey(stored);
  if (stored && key === null) {
    return {
      file_url: null,
      has_file: false,
      external_url: row.external_url ?? stored,
    };
  }
  return {
    file_url: null,
    has_file: key !== null,
    external_url: row.external_url,
  };
}

/**
 * A raw course_materials row made JSON-safe: the stored key is replaced by
 * file evidence and the BigInt `file_size_bytes` (which JSON.stringify cannot
 * serialize) becomes a number.
 */
export function serializeMaterialRow<
  T extends Pick<MaterialFileRow, 'file_url' | 'external_url'> & {
    file_size_bytes?: bigint | number | null;
  },
>(row: T) {
  return {
    ...row,
    ...materialFileFields(row),
    ...(typeof row.file_size_bytes === 'bigint'
      ? { file_size_bytes: Number(row.file_size_bytes) }
      : {}),
  };
}

/**
 * Mint the download capability for a material the caller is ALREADY
 * authorized to read: only a usable record bound to this material (or its
 * uploader's pre-binding record), or a record-less legacy key.
 */
export async function materialDownloadUrl(
  prisma: Pick<Prisma.TransactionClient, 'file_records'>,
  sign: SignEvidenceDownload,
  material: MaterialFileRow,
): Promise<string> {
  const [link] = await resolveEvidenceLinks(prisma, sign, material.tenant_id, [
    {
      locator: material.file_url,
      binding: materialBinding(material.id),
      category: FileCategory.DOCUMENT,
      fileName: material.title,
      uploaderId: material.uploaded_by,
      legacyPrefix: materialLegacyPrefix(material.tenant_id),
    },
  ]);
  if (link.url) return link.url;
  if (
    link.ingestState === FileIngestState.QUARANTINED ||
    link.ingestState === FileIngestState.SCAN_PENDING
  ) {
    throw new DomainException(
      ErrorCode.FILE_NOT_READY,
      'The material file is still being checked; retry shortly',
      { retryable: true },
    );
  }
  throw new NotFoundException('Course material file not available');
}

/**
 * A legacy `lms-materials` key names no material, and the retired create
 * routes stored client-supplied locators, so other materials may point at the
 * same object. Its last segment (`{uuid}-{name}`, unchanged by URL encoding)
 * identifies that object: any other material of the tenant whose locator
 * contains it keeps the bytes. A wildcard-broad match only keeps more bytes.
 */
async function legacyObjectReferencedByAnotherMaterial(
  tx: Pick<Prisma.TransactionClient, 'course_materials'>,
  material: Pick<MaterialFileRow, 'id' | 'tenant_id'>,
  key: string,
): Promise<boolean> {
  const other = await tx.course_materials.findFirst({
    where: {
      tenant_id: material.tenant_id,
      id: { not: material.id },
      file_url: { contains: key.slice(key.lastIndexOf('/') + 1) },
    },
    select: { id: true },
  });
  return other !== null;
}

/**
 * Inside a material delete (or file detach) transaction: retire the bound
 * record, purge a legacy object fail-closed when no other material still
 * references it, or keep the bytes — never a destruction primitive for a
 * stored client locator.
 */
export async function removeMaterialEvidence(
  tx: Pick<Prisma.TransactionClient, 'file_records' | 'course_materials'>,
  deps: { client: MaterialStorageClient; logger: Logger },
  material: Pick<
    MaterialFileRow,
    'id' | 'tenant_id' | 'file_url' | 'uploaded_by'
  >,
): Promise<EvidenceRemoval> {
  const plan = await planEvidenceRemoval(tx, {
    tenantId: material.tenant_id,
    key: uploadsObjectKey(material.file_url),
    binding: materialBinding(material.id),
    legacyPrefix: materialLegacyPrefix(material.tenant_id),
    uploaderId: material.uploaded_by,
    referencedElsewhere: (key) =>
      legacyObjectReferencedByAnotherMaterial(tx, material, key),
  });
  if (plan === 'purge-legacy') {
    await removeMaterialStorageObject({
      client: deps.client,
      logger: deps.logger,
      fileUrl: material.file_url,
      tenantId: material.tenant_id,
      materialId: material.id,
    });
  } else if (plan === 'keep-bytes' && material.file_url) {
    deps.logger.warn(
      `${MATERIAL_BYTES_KEPT_MARKER} id="${material.id}": stored locator is ` +
        'owned by another record, still referenced by another material, ' +
        'external, or not the retired writer shape; bytes were not purged ' +
        'from this delete',
    );
  }
  return plan;
}
