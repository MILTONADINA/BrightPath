import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { ConfirmUploadDto, FileCategory } from './dto';
import { FileCustodyState } from '../common/custody/file-custody-state';

/**
 * Feature 26 FR-012: a confirm DTO after the server resolved the object path
 * (and school) from the reservation named by `intentId`.
 */
export type ResolvedConfirmUploadDto = ConfirmUploadDto & {
  path: string;
  organizationId: string | null;
};

export interface ConfirmedFileData {
  tenantId: string;
  path: string;
  requestedBy: string;
  category: FileCategory;
  resolvedMime: string;
  resolvedSize: number;
  entityType?: string;
  entityId?: string;
  /** FR-012: the reservation id the confirm is bound to. */
  intentId?: string;
  /** Leaf school inherited from the reservation; never client-supplied. */
  organizationId?: string | null;
  /** Feature 73 FR-008: backend sha256 of the confirmed bytes. */
  confirmedHash?: string;
  /** Feature 73 FR-008: provider object version (eTag) at confirmation. */
  confirmedVersion?: string | null;
}

type ConfirmationClaim = Pick<
  ConfirmedFileData,
  'tenantId' | 'path' | 'requestedBy' | 'category' | 'intentId'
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
      ...(input.intentId ? { id: input.intentId } : {}),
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
        ...(input.intentId ? { id: input.intentId } : {}),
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
      where: {
        id: intent.id,
        tenant_id: input.tenantId,
        requested_by: input.requestedBy,
        consumed_at: null,
        expires_at: { gt: now },
      },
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
        // FR-012: business metadata never retains an authority-bearing URL.
        url: '',
        // FR-014: exact bytes confirm only to quarantine; a scan decides.
        custody_state: FileCustodyState.QUARANTINED,
        organization_id: intent.organization_id ?? null,
        entity_type: input.entityType ?? null,
        entity_id: input.entityId ?? null,
        uploaded_by: input.requestedBy,
        // Confirmation quarantines only; a separately authorized scan
        // promotes to USABLE or REJECTED (FR-008, FR-009).
        lifecycle_state: 'QUARANTINED',
        confirmed_hash: input.confirmedHash ?? null,
        confirmed_version: input.confirmedVersion ?? null,
      },
    });
  });
}
