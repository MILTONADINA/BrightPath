import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { FileCategory } from './dto';
import { FileIngestState } from './file-ingest-state';
import { isScanActionable } from './file-scan.helper';

/**
 * INV-STORAGE-006 — the business resources a canonical upload may be bound
 * to, stored in `file_records.entity_type`. None of them is in the
 * INV-AUTHZ-029 read catalogue, so `GET /files/:id` stays uploader-only for a
 * bound record and every other reader goes through the owning domain's own
 * authorized read (see file-evidence-links.helper.ts).
 */
export enum FileBindingType {
  ASSIGNMENT = 'assignment',
  ASSIGNMENT_SUBMISSION = 'assignment_submission',
  COURSE_MATERIAL = 'course_material',
  DOCUMENT = 'document',
}

export interface FileBinding {
  entityType: FileBindingType;
  entityId: string;
}

/** The caller-owned upload a domain attach or create names by opaque id. */
export interface OwnedFileRequest {
  fileId: string;
  tenantId: string;
  callerId: string;
  category: FileCategory;
}

/** The record columns a business row is built from. */
export interface AttachableFile {
  id: string;
  path: string;
  file_name: string;
  mime_type: string;
  size_bytes: bigint;
}

/** The one bounded inspection attempt an uploader may trigger. */
export interface FileReconciler {
  reconcileFile(fileId: string, tenantId: string): Promise<FileIngestState>;
}

/** Works for PrismaService and for an open interactive-transaction client. */
export type FileRecordsClient = Pick<Prisma.TransactionClient, 'file_records'>;

const ATTACH_SELECT = {
  id: true,
  tenant_id: true,
  path: true,
  file_name: true,
  mime_type: true,
  size_bytes: true,
  object_etag: true,
  ingest_state: true,
  scan_attempts: true,
  scan_started_at: true,
} as const;

/** Tenant + uploader + category + not deleted: the caller's own upload. */
function ownedFileWhere(req: OwnedFileRequest) {
  return {
    id: req.fileId,
    tenant_id: req.tenantId,
    uploaded_by: req.callerId,
    category: req.category,
    deleted_at: null,
  };
}

function fileNotFound(): never {
  throw new DomainException(
    ErrorCode.FILE_NOT_FOUND,
    'Uploaded file not found',
  );
}

/**
 * Resolve an opaque file id to the caller's own confirmed upload in this
 * tenant and category, and require it to be USABLE. A row still awaiting
 * inspection gets at most one bounded attempt (the uploader relationship is
 * already proven by the predicate); REJECTED is terminal; anything else is a
 * typed retryable outcome. Someone else's file is answered like a missing
 * one so its existence is never confirmed.
 */
export async function requireAttachableOwnedFile(
  prisma: FileRecordsClient,
  scan: FileReconciler,
  req: OwnedFileRequest,
  now: Date = new Date(),
): Promise<AttachableFile> {
  if (!req.fileId || !req.tenantId || !req.callerId) fileNotFound();
  const row = await prisma.file_records.findFirst({
    where: ownedFileWhere(req),
    select: ATTACH_SELECT,
  });
  if (!row) fileNotFound();

  let state = row.ingest_state as FileIngestState;
  if (isScanActionable(row, now)) {
    state = await scan.reconcileFile(row.id, req.tenantId);
  }
  if (state === FileIngestState.USABLE) {
    // Legacy rows are queued for the scanner (`scan_pending`, policy
    // `legacy-preinspection`), never marked usable by the migration. A row that
    // is USABLE yet has no recorded object_etag was not produced by an
    // inspection of its object, so it is not accepted as business evidence.
    if (!row.object_etag) {
      throw new DomainException(
        ErrorCode.FILE_NOT_FOUND,
        'This file predates upload inspection; upload it again',
      );
    }
    return {
      id: row.id,
      path: row.path,
      file_name: row.file_name,
      mime_type: row.mime_type,
      size_bytes: row.size_bytes,
    };
  }
  if (state === FileIngestState.REJECTED) {
    throw new DomainException(
      ErrorCode.FILE_REJECTED,
      'The uploaded file failed inspection and cannot be attached',
      { fileId: row.id },
    );
  }
  throw new DomainException(
    ErrorCode.FILE_NOT_READY,
    'The uploaded file is still being checked; retry shortly',
    { fileId: row.id, ingestState: state, retryable: true },
  );
}

/**
 * Bind the caller's USABLE upload to exactly one business resource. Must run
 * inside the transaction that then finds-or-creates the business row: the
 * UPDATE takes the record's row lock, so concurrent attaches of one file
 * serialize, a replay to the SAME resource matches again (idempotent) and an
 * attach to a DIFFERENT resource matches nothing and is refused.
 */
export async function bindFileToEntity(
  tx: FileRecordsClient,
  req: OwnedFileRequest,
  binding: FileBinding,
): Promise<void> {
  const { count } = await tx.file_records.updateMany({
    where: {
      ...ownedFileWhere(req),
      ingest_state: FileIngestState.USABLE,
      // Inspected objects always carry the etag they were verified against.
      object_etag: { not: null },
      OR: [
        { entity_id: null },
        { entity_type: binding.entityType, entity_id: binding.entityId },
      ],
    },
    data: { entity_type: binding.entityType, entity_id: binding.entityId },
  });
  if (count !== 1) {
    throw new DomainException(
      ErrorCode.FILE_ALREADY_ATTACHED,
      'This file is attached elsewhere or is no longer attachable',
      { fileId: req.fileId },
    );
  }
}

/** The business row whose canonical record a domain delete retires. */
export interface RetireEvidenceRequest {
  tenantId: string;
  /** Server-internal key stored on the business row. */
  key: string | null | undefined;
  binding: FileBinding;
  /** The business row's uploader: admits an unbound pre-binding record. */
  uploaderId?: string | null;
}

/**
 * Soft-delete the canonical record bound to this business row, in the
 * caller's transaction, so no new capability can be minted for it; the
 * retention reaper destroys the bytes. Returns false when no such record
 * exists (a legacy row, or a locator owned by something else) — the caller
 * must then decide on the legacy branch and MUST NOT purge foreign bytes.
 */
export async function retireBoundEvidence(
  tx: FileRecordsClient,
  req: RetireEvidenceRequest,
  now: Date = new Date(),
): Promise<boolean> {
  if (!req.key) return false;
  const { count } = await tx.file_records.updateMany({
    where: {
      tenant_id: req.tenantId,
      path: req.key,
      deleted_at: null,
      OR: [
        {
          entity_type: req.binding.entityType,
          entity_id: req.binding.entityId,
        },
        ...(req.uploaderId
          ? [{ entity_id: null, uploaded_by: req.uploaderId }]
          : []),
      ],
    },
    data: { deleted_at: now },
  });
  return count === 1;
}

/** True when ANY canonical record (live or deleted) claims this key. */
export async function keyHasCanonicalRecord(
  prisma: FileRecordsClient,
  tenantId: string,
  key: string,
): Promise<boolean> {
  const row = await prisma.file_records.findFirst({
    where: { tenant_id: tenantId, path: key },
    select: { id: true },
  });
  return row !== null;
}

/** How a create-with-file finds and builds its one business row. */
export interface CreateWithBoundFileInput<T extends { id: string }> {
  req: OwnedFileRequest;
  entityType: FileBindingType;
  /** The caller's row this upload is already bound to (replay), if live. */
  findReplay: (entityId: string) => Promise<T | null>;
  /** Insert the business row inside the bind transaction. */
  create: (tx: Prisma.TransactionClient, file: AttachableFile) => Promise<T>;
}

/**
 * Create ONE business row that carries the caller's USABLE upload
 * (INV-STORAGE-006). A create whose response was lost replays onto the row
 * the upload is already bound to; otherwise the row is inserted and the
 * record bound in the same transaction, so a file bound to another row
 * (including a concurrent create) rolls this insert back.
 */
export async function createWithBoundFile<T extends { id: string }>(
  prisma: PrismaService,
  scan: FileReconciler,
  input: CreateWithBoundFileInput<T>,
): Promise<T> {
  const { req } = input;
  const bound = await prisma.file_records.findFirst({
    where: {
      id: req.fileId,
      tenant_id: req.tenantId,
      uploaded_by: req.callerId,
      category: req.category,
      deleted_at: null,
      entity_type: input.entityType,
    },
    select: { entity_id: true },
  });
  if (bound?.entity_id) {
    const existing = await input.findReplay(bound.entity_id);
    if (existing) return existing;
    throw new DomainException(
      ErrorCode.FILE_ALREADY_ATTACHED,
      'This file is attached elsewhere or is no longer attachable',
      { fileId: req.fileId },
    );
  }
  const file = await requireAttachableOwnedFile(prisma, scan, req);
  return prisma.$transaction(async (tx) => {
    const row = await input.create(tx, file);
    await bindFileToEntity(tx, req, {
      entityType: input.entityType,
      entityId: row.id,
    });
    return row;
  });
}
