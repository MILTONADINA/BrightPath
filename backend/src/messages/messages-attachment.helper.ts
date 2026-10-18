import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FilesStorageService } from '../files/files-storage.service';
import { FileIngestState } from '../files/file-ingest-state';
import { withAppliedFileSchema } from '../files/file-schema-gate.helper';

const SIGNED_OBJECT_MARKER = '/storage/v1/object/sign/uploads/';

function signedStoragePath(value: string): string | null {
  try {
    const pathname = new URL(value).pathname;
    const markerAt = pathname.indexOf(SIGNED_OBJECT_MARKER);
    if (markerAt < 0) return null;
    const encoded = pathname.slice(markerAt + SIGNED_OBJECT_MARKER.length);
    return decodeURIComponent(encoded);
  } catch {
    return null;
  }
}

/** The attachment reference a sender may supply. */
export interface AttachmentReference {
  /** Canonical: the opaque id returned by POST /files/confirm. */
  attachmentFileId?: string;
  /** Transitional: the signed read URL minted by GET /files/:id. */
  attachmentUrl?: string;
}

function attachmentNotFound(): never {
  throw new DomainException(
    ErrorCode.FILE_NOT_FOUND,
    'Confirmed chat attachment not found',
  );
}

/**
 * INV-AUTHZ-030 / INV-STORAGE-004: a message attachment is a reference to one
 * confirmed, USABLE, sender-owned, tenant-owned chat file — resolved by file
 * id, or by the exact signed-storage URL shape the read path minted. Any other
 * URL is refused, and a quarantined or rejected object is never attachable:
 * an unverified link or uninspected bytes are never persisted as evidence.
 */
export function durableMessageAttachments(
  prisma: PrismaService,
  reference: AttachmentReference,
  clientMessageId: string | undefined,
  tenantId: string,
  senderId: string,
): Promise<Record<string, unknown>> {
  return withAppliedFileSchema('Message attachment', () =>
    resolveDurableAttachments(
      prisma,
      reference,
      clientMessageId,
      tenantId,
      senderId,
    ),
  );
}

async function resolveDurableAttachments(
  prisma: PrismaService,
  reference: AttachmentReference,
  clientMessageId: string | undefined,
  tenantId: string,
  senderId: string,
): Promise<Record<string, unknown>> {
  const attachments: Record<string, unknown> = { clientMessageId };
  const { attachmentFileId, attachmentUrl } = reference;
  if (!attachmentFileId && !attachmentUrl) return attachments;

  const identity = attachmentFileId
    ? { id: attachmentFileId }
    : { path: signedStoragePath(attachmentUrl as string) ?? undefined };
  if (identity.id === undefined && identity.path === undefined) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'attachmentUrl must be a signed BrightPath file URL; use attachmentFileId',
    );
  }

  const file = await prisma.file_records.findFirst({
    where: {
      ...identity,
      tenant_id: tenantId,
      uploaded_by: senderId,
      category: 'chat_attachment',
      ingest_state: FileIngestState.USABLE,
      deleted_at: null,
    },
    select: { id: true, path: true },
  });
  if (!file) attachmentNotFound();
  attachments.fileId = file.id;
  attachments.path = file.path;
  return attachments;
}

/** Mint a fresh URL only after the caller's conversation access was verified. */
export async function freshMessageAttachmentUrl(
  prisma: PrismaService,
  storage: FilesStorageService,
  attachments: Record<string, unknown> | null,
  tenantId: string,
): Promise<string | null> {
  const fileId = attachments?.fileId;
  if (typeof fileId !== 'string') {
    // Rows written before INV-AUTHZ-030 may still carry a legacy external
    // link; it is echoed as stored, never re-resolved.
    return (attachments?.url as string | undefined) ?? null;
  }
  const file = await withAppliedFileSchema('Message attachment read', () =>
    prisma.file_records.findFirst({
      where: {
        id: fileId,
        tenant_id: tenantId,
        category: 'chat_attachment',
        ingest_state: FileIngestState.USABLE,
        deleted_at: null,
      },
      select: {
        path: true,
        file_name: true,
        category: true,
      },
    }),
  );
  if (!file) return null;
  return (
    (await storage.getSignedDownloadUrl(
      file.path,
      file.file_name,
      file.category,
    )) ?? null
  );
}
