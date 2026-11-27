import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FilesStorageService } from '../files/files-storage.service';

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

/** Replace a short-lived Supabase URL with the confirmed, tenant-owned file id. */
export async function durableMessageAttachments(
  prisma: PrismaService,
  attachmentUrl: string | undefined,
  clientMessageId: string | undefined,
  tenantId: string,
  senderId: string,
): Promise<Record<string, unknown>> {
  const attachments: Record<string, unknown> = { clientMessageId };
  if (!attachmentUrl) return attachments;

  const path = signedStoragePath(attachmentUrl);
  if (!path) {
    // FR-025 (features/feature-09): a public or provider URL is never stored as
    // an attachment. Only a confirmed file-lifecycle upload is accepted.
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'Attachments must be uploaded through the file lifecycle',
      { field: 'attachmentUrl' },
    );
  }

  const file = await prisma.file_records.findFirst({
    where: {
      tenant_id: tenantId,
      path,
      uploaded_by: senderId,
      category: 'chat_attachment',
      deleted_at: null,
      // FR-025: only a scanned, USABLE object of the file lifecycle is attached;
      // a QUARANTINED, REJECTED or other non-usable upload is refused.
      lifecycle_state: 'USABLE',
    },
    select: { id: true, path: true },
  });
  if (!file) {
    throw new DomainException(
      ErrorCode.FILE_NOT_FOUND,
      'Confirmed chat attachment not found',
    );
  }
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
    return (attachments?.url as string | undefined) ?? null;
  }
  const file = await prisma.file_records.findFirst({
    where: {
      id: fileId,
      tenant_id: tenantId,
      category: 'chat_attachment',
      deleted_at: null,
    },
    select: {
      path: true,
      file_name: true,
      category: true,
    },
  });
  if (!file) return null;
  return (
    (await storage.getSignedDownloadUrl(
      file.path,
      file.file_name,
      file.category,
    )) ?? null
  );
}
