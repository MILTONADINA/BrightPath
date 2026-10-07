import { Logger, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { FileCategory } from '../files/dto';
import {
  AttachableFile,
  bindFileToEntity,
  FileBinding,
  FileBindingType,
  FileReconciler,
  OwnedFileRequest,
  requireAttachableOwnedFile,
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

/** The resolved upload a material create binds once its row exists. */
export interface MaterialFileAttachment {
  req: OwnedFileRequest;
  file: AttachableFile;
}

export type PreparedMaterialFile =
  | { kind: 'attach'; attachment: MaterialFileAttachment }
  | { kind: 'replay'; materialId: string };

/**
 * Before a material is created: a replay of a create whose response was lost
 * finds the material this upload is already bound to; otherwise the caller's
 * own upload must be USABLE (one bounded inspection allowed).
 */
export async function prepareMaterialFile(
  prisma: PrismaService,
  scan: FileReconciler,
  input: { tenantId: string; userId: string; fileId: string },
): Promise<PreparedMaterialFile> {
  const req: OwnedFileRequest = {
    fileId: input.fileId,
    tenantId: input.tenantId,
    callerId: input.userId,
    category: FileCategory.DOCUMENT,
  };
  const bound = await prisma.file_records.findFirst({
    where: {
      id: input.fileId,
      tenant_id: input.tenantId,
      uploaded_by: input.userId,
      category: FileCategory.DOCUMENT,
      deleted_at: null,
      entity_type: FileBindingType.COURSE_MATERIAL,
    },
    select: { entity_id: true },
  });
  if (bound?.entity_id) return { kind: 'replay', materialId: bound.entity_id };
  const file = await requireAttachableOwnedFile(prisma, scan, req);
  return { kind: 'attach', attachment: { req, file } };
}

/** Inside the material-create transaction, once the row exists. */
export function bindMaterialFile(
  tx: Pick<Prisma.TransactionClient, 'file_records'>,
  attachment: MaterialFileAttachment,
  materialId: string,
): Promise<void> {
  return bindFileToEntity(tx, attachment.req, materialBinding(materialId));
}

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
  const prepared = await prepareMaterialFile(prisma, scan, {
    tenantId: input.tenantId,
    userId: input.userId,
    fileId: input.fileId,
  });
  if (prepared.kind === 'replay') {
    const existing = await prisma.course_materials.findFirst({
      where: {
        id: prepared.materialId,
        tenant_id: input.tenantId,
        uploaded_by: input.userId,
      },
    });
    if (existing) return existing;
    throw new DomainException(
      ErrorCode.FILE_ALREADY_ATTACHED,
      'This file is attached elsewhere or is no longer attachable',
      { fileId: input.fileId },
    );
  }
  const { file } = prepared.attachment;
  return prisma.$transaction(async (tx) => {
    const created = await tx.course_materials.create({
      data: {
        ...input.data,
        file_url: file.path,
        file_size_bytes: file.size_bytes,
      },
    });
    await bindMaterialFile(tx, prepared.attachment, created.id);
    return created;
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
 * Inside a material delete (or file detach) transaction: retire the bound
 * record, purge a legacy object fail-closed, or keep bytes another record
 * owns — never a destruction primitive for a stored client locator.
 */
export async function removeMaterialEvidence(
  tx: Pick<Prisma.TransactionClient, 'file_records'>,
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
        'owned by another record, external, or not the retired writer shape; ' +
        'bytes were not purged from this delete',
    );
  }
  return plan;
}
