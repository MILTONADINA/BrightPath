import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { FileCategory } from './dto';
import { FileIngestState } from './file-ingest-state';

export interface ConfirmedFileData {
  tenantId: string;
  path: string;
  requestedBy: string;
  category: FileCategory;
  resolvedMime: string;
  resolvedSize: number;
  /** Storage eTag of the exact object being confirmed (INV-STORAGE-004). */
  resolvedEtag: string;
  entityType?: string;
  entityId?: string;
}

type ConfirmationClaim = Pick<
  ConfirmedFileData,
  'tenantId' | 'path' | 'requestedBy' | 'category'
>;

type FileRecordClient = Pick<
  Prisma.TransactionClient,
  'file_records' | 'file_upload_intents'
>;

function denied(message: string): never {
  throw new DomainException(ErrorCode.OPERATION_NOT_PERMITTED, message);
}

function assertExistingOwner(
  existing: { deleted_at: Date | null; uploaded_by: string | null },
  requestedBy: string,
): void {
  if (existing.deleted_at) {
    denied('A deleted storage path cannot be confirmed again');
  }
  if (existing.uploaded_by !== requestedBy) {
    denied('This storage path belongs to another uploader');
  }
}

/**
 * INV-STORAGE-005: clients hold an opaque reservation id, never a provider
 * path. Resolve the id to the path the server chose at reservation time,
 * bound to this tenant, caller and category. Consumption/expiry are NOT
 * predicated here: a replayed confirmation whose response was lost must reach
 * the existing row through the normal idempotent path below.
 */
export async function resolveReservationPath(
  prisma: PrismaService,
  input: { reservationId: string } & Omit<ConfirmationClaim, 'path'>,
): Promise<string> {
  const intent = await prisma.file_upload_intents.findFirst({
    where: {
      id: input.reservationId,
      tenant_id: input.tenantId,
      requested_by: input.requestedBy,
      category: input.category,
    },
    select: { path: true },
  });
  if (!intent) denied('No upload reservation exists for this caller');
  return intent.path;
}

/** Reject stale/unissued paths before storage metadata is read or removed. */
export async function preflightFileConfirmation(
  prisma: PrismaService,
  input: ConfirmationClaim,
) {
  const existing = await prisma.file_records.findFirst({
    where: { tenant_id: input.tenantId, path: input.path },
  });
  if (existing) {
    assertExistingOwner(existing, input.requestedBy);
    return existing;
  }

  const intent = await prisma.file_upload_intents.findFirst({
    where: {
      tenant_id: input.tenantId,
      path: input.path,
      requested_by: input.requestedBy,
      category: input.category,
      consumed_at: null,
      expires_at: { gt: new Date() },
    },
    select: { id: true },
  });
  if (!intent) {
    denied('No active upload intent exists for this storage path');
  }
  return null;
}

/**
 * Consume the server-issued upload intent and create its file row in one DB
 * transaction. A path is a permanent storage-key claim: a deleted row is a
 * tombstone and can only be restored by a future explicit administrator flow.
 *
 * INV-STORAGE-004: confirmation lands the object in QUARANTINED only, with
 * the eTag/size identity a later inspection must re-verify. It never marks
 * the object usable and never attaches it. A replay returns the one existing
 * row in whatever typed state it has reached.
 */
export async function registerConfirmedFile(
  prisma: PrismaService,
  input: ConfirmedFileData,
) {
  return prisma.$transaction(async (tx: FileRecordClient) => {
    const existing = await tx.file_records.findFirst({
      where: { tenant_id: input.tenantId, path: input.path },
    });
    if (existing) {
      assertExistingOwner(existing, input.requestedBy);
      return existing;
    }

    const now = new Date();
    const intent = await tx.file_upload_intents.findFirst({
      where: {
        tenant_id: input.tenantId,
        path: input.path,
        requested_by: input.requestedBy,
        category: input.category,
        consumed_at: null,
        expires_at: { gt: now },
      },
    });
    if (!intent) {
      denied('No active upload intent exists for this storage path');
    }

    const claim = await tx.file_upload_intents.updateMany({
      where: { id: intent.id, consumed_at: null, expires_at: { gt: now } },
      data: { consumed_at: now },
    });
    if (claim.count !== 1) {
      denied('This upload intent has already been consumed or expired');
    }

    return tx.file_records.create({
      data: {
        tenant_id: input.tenantId,
        path: input.path,
        file_name: intent.file_name,
        mime_type: input.resolvedMime,
        size_bytes: BigInt(Math.max(0, Math.trunc(input.resolvedSize))),
        category: intent.category,
        url: '',
        entity_type: input.entityType ?? null,
        entity_id: input.entityId ?? null,
        uploaded_by: input.requestedBy,
        ingest_state: FileIngestState.QUARANTINED,
        object_etag: input.resolvedEtag,
      },
    });
  });
}
