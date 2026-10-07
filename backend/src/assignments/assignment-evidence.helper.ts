import type { Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { FileCategory } from '../files/dto';
import { FileIngestState } from '../files/file-ingest-state';
import {
  AttachableFile,
  bindFileToEntity,
  FileBinding,
  FileBindingType,
  FileReconciler,
  keyHasCanonicalRecord,
  OwnedFileRequest,
  requireAttachableOwnedFile,
  retireBoundEvidence,
} from '../files/file-binding.helper';
import {
  EvidenceState,
  isLegacyEvidenceKey,
  resolveEvidenceLinks,
  SignEvidenceDownload,
} from '../files/file-evidence-links.helper';
import {
  type AttachmentStorageClient,
  removeAttachmentStorageObject,
} from './assignment-file-object-delete.helper';

/**
 * INV-STORAGE-006 for assignment and submission attachments. Bytes arrive
 * only through the canonical reservation → confirm → inspection lifecycle;
 * these helpers bind the caller's USABLE upload to one assignment or
 * submission, project reads without a provider path, and decide what a
 * delete may do with the bytes. Authorization of the assignment/submission
 * itself stays with the calling service and always runs first.
 */

/** Exact key prefixes the retired multipart writer produced (legacy shape). */
export const assignmentLegacyPrefix = (
  tenantId: string,
  assignmentId: string,
) => `${tenantId}/assignments/${assignmentId}/`;
export const submissionLegacyPrefix = (
  tenantId: string,
  submissionId: string,
) => `${tenantId}/submissions/${submissionId}/`;

export const assignmentBinding = (assignmentId: string): FileBinding => ({
  entityType: FileBindingType.ASSIGNMENT,
  entityId: assignmentId,
});
export const submissionBinding = (submissionId: string): FileBinding => ({
  entityType: FileBindingType.ASSIGNMENT_SUBMISSION,
  entityId: submissionId,
});

/** What an attach returns: identity and metadata only — no path, no URL. */
export interface AttachedEvidenceView {
  id: string;
  fileId: string;
  name: string;
  type: string;
  size: number;
  ingestState: FileIngestState.USABLE;
}

/** One attachment on a read: a capability only when it may be served. */
export interface EvidenceFileView {
  id: string;
  fileId: string | null;
  name: string;
  url: string | null;
  type: string;
  size: number;
  ingestState: EvidenceState;
}

/** The attachment-table columns a read projects. */
export interface EvidenceRowLike {
  id: string;
  file_name: string;
  file_path: string;
  file_size: number | null;
  mime_type: string | null;
}

const ATTACHED_ROW_SELECT = {
  id: true,
  file_name: true,
  file_size: true,
  mime_type: true,
} as const;

type AttachedRow = {
  id: string;
  file_name: string;
  file_size: number | null;
  mime_type: string | null;
};

function attachedView(row: AttachedRow, file: AttachableFile) {
  return {
    id: row.id,
    fileId: file.id,
    name: row.file_name,
    type: row.mime_type ?? file.mime_type,
    size: row.file_size ?? Number(file.size_bytes),
    ingestState: FileIngestState.USABLE as const,
  };
}

function ownedAssignmentUpload(
  tenantId: string,
  userId: string,
  fileId: string,
): OwnedFileRequest {
  return {
    fileId,
    tenantId,
    callerId: userId,
    category: FileCategory.ASSIGNMENT,
  };
}

export interface AttachEvidenceInput {
  tenantId: string;
  userId: string;
  fileId: string;
}

/**
 * Attach the caller's USABLE upload to an assignment the caller is already
 * authorized to modify. Bind + find-or-create share one transaction so a
 * replay returns the existing row and a concurrent attach waits on the bind.
 */
export async function attachAssignmentEvidence(
  prisma: PrismaService,
  scan: FileReconciler,
  input: AttachEvidenceInput & { assignmentId: string },
): Promise<AttachedEvidenceView> {
  const req = ownedAssignmentUpload(input.tenantId, input.userId, input.fileId);
  const file = await requireAttachableOwnedFile(prisma, scan, req);
  const row = await prisma.$transaction(async (tx) => {
    await bindFileToEntity(tx, req, assignmentBinding(input.assignmentId));
    const existing = await tx.assignment_files.findFirst({
      where: {
        tenant_id: input.tenantId,
        assignment_id: input.assignmentId,
        file_path: file.path,
      },
      select: ATTACHED_ROW_SELECT,
    });
    if (existing) return existing;
    return tx.assignment_files.create({
      data: {
        tenant_id: input.tenantId,
        assignment_id: input.assignmentId,
        file_name: file.file_name,
        file_path: file.path,
        file_size: Number(file.size_bytes),
        mime_type: file.mime_type,
        uploaded_by: input.userId,
      },
      select: ATTACHED_ROW_SELECT,
    });
  });
  return attachedView(row, file);
}

/** As attachAssignmentEvidence, for a submission the caller may modify. */
export async function attachSubmissionEvidence(
  prisma: PrismaService,
  scan: FileReconciler,
  input: AttachEvidenceInput & { submissionId: string },
): Promise<AttachedEvidenceView> {
  const req = ownedAssignmentUpload(input.tenantId, input.userId, input.fileId);
  const file = await requireAttachableOwnedFile(prisma, scan, req);
  const row = await prisma.$transaction(async (tx) => {
    await bindFileToEntity(tx, req, submissionBinding(input.submissionId));
    const existing = await tx.submission_files.findFirst({
      where: {
        tenant_id: input.tenantId,
        submission_id: input.submissionId,
        file_path: file.path,
      },
      select: ATTACHED_ROW_SELECT,
    });
    if (existing) return existing;
    return tx.submission_files.create({
      data: {
        tenant_id: input.tenantId,
        submission_id: input.submissionId,
        file_name: file.file_name,
        file_path: file.path,
        file_size: Number(file.size_bytes),
        mime_type: file.mime_type,
      },
      select: ATTACHED_ROW_SELECT,
    });
  });
  return attachedView(row, file);
}

/**
 * Project attachment rows of ONE already-authorized parent into read views.
 * `parentOf` names each row's parent so submission rows of several
 * submissions resolve against their own binding and legacy prefix.
 */
export async function evidenceFileViews(
  prisma: Pick<Prisma.TransactionClient, 'file_records'>,
  sign: SignEvidenceDownload,
  tenantId: string,
  kind: 'assignment' | 'submission',
  rows: readonly (EvidenceRowLike & { parentId: string })[],
): Promise<EvidenceFileView[]> {
  const links = await resolveEvidenceLinks(
    prisma,
    sign,
    tenantId,
    rows.map((row) => ({
      locator: row.file_path,
      binding:
        kind === 'assignment'
          ? assignmentBinding(row.parentId)
          : submissionBinding(row.parentId),
      category: FileCategory.ASSIGNMENT,
      fileName: row.file_name,
      legacyPrefix:
        kind === 'assignment'
          ? assignmentLegacyPrefix(tenantId, row.parentId)
          : submissionLegacyPrefix(tenantId, row.parentId),
    })),
  );
  return rows.map((row, index) => ({
    id: row.id,
    fileId: links[index].fileId,
    name: row.file_name,
    url: links[index].url,
    type: row.mime_type ?? '',
    size: row.file_size ?? 0,
    ingestState: links[index].ingestState,
  }));
}

/** Submission rows of several submissions → views grouped by submission. */
export async function submissionEvidenceByParent(
  prisma: Pick<Prisma.TransactionClient, 'file_records'>,
  sign: SignEvidenceDownload,
  tenantId: string,
  rows: readonly (EvidenceRowLike & { submission_id: string })[],
): Promise<Map<string, EvidenceFileView[]>> {
  const views = await evidenceFileViews(
    prisma,
    sign,
    tenantId,
    'submission',
    rows.map((row) => ({ ...row, parentId: row.submission_id })),
  );
  const grouped = new Map<string, EvidenceFileView[]>();
  rows.forEach((row, index) => {
    const list = grouped.get(row.submission_id) ?? [];
    list.push(views[index]);
    grouped.set(row.submission_id, list);
  });
  return grouped;
}

/**
 * What a delete may do with an attachment's bytes, decided inside the delete
 * transaction: `retired` — the bound canonical record was soft-deleted with
 * the row (the retention reaper owns the bytes); `purge-legacy` — no record
 * exists and the key has the retired writer's exact shape, so the caller
 * purges it fail-closed; `keep-bytes` — the key belongs to some other record
 * or has an unknown shape, and its bytes MUST NOT be purged from here.
 */
export type EvidenceRemoval = 'retired' | 'purge-legacy' | 'keep-bytes';

export async function planEvidenceRemoval(
  tx: Pick<Prisma.TransactionClient, 'file_records'>,
  input: {
    tenantId: string;
    key: string | null | undefined;
    binding: FileBinding;
    legacyPrefix: string;
  },
): Promise<EvidenceRemoval> {
  if (await retireBoundEvidence(tx, input)) return 'retired';
  if (!input.key) return 'keep-bytes';
  if (await keyHasCanonicalRecord(tx, input.tenantId, input.key)) {
    return 'keep-bytes';
  }
  return isLegacyEvidenceKey(input.key, input.tenantId, input.legacyPrefix)
    ? 'purge-legacy'
    : 'keep-bytes';
}

/** Grep-able marker: a deleted attachment's bytes were deliberately kept. */
export const ATTACHMENT_BYTES_KEPT_MARKER = 'ATTACHMENT_BYTES_KEPT';

export interface RemoveAttachmentEvidenceInput {
  table: 'assignment_files' | 'submission_files';
  rowId: string;
  tenantId: string;
  key: string | null | undefined;
  binding: FileBinding;
  legacyPrefix: string;
}

/**
 * Delete one attachment row (already authorized by the caller) together with
 * what INV-STORAGE-006 allows for its bytes, in ONE transaction: a bound
 * canonical record is retired with the row; a legacy object is purged
 * fail-closed first (a refused purge rolls the row back); any other key's
 * bytes are kept and logged, never destroyed from here.
 */
export function removeAttachmentEvidence(
  prisma: PrismaService,
  deps: { client: AttachmentStorageClient; logger: Logger },
  input: RemoveAttachmentEvidenceInput,
): Promise<EvidenceRemoval> {
  return prisma.$transaction(
    async (tx) => {
      const plan = await applyEvidenceRemoval(tx, deps, input);
      const where = { id: input.rowId, tenant_id: input.tenantId };
      if (input.table === 'assignment_files') {
        await tx.assignment_files.deleteMany({ where });
      } else {
        await tx.submission_files.deleteMany({ where });
      }
      return plan;
    },
    { timeout: 15_000 },
  );
}

/** Plan + carry out the byte side of a removal inside the caller's tx. */
export async function applyEvidenceRemoval(
  tx: Pick<Prisma.TransactionClient, 'file_records'>,
  deps: { client: AttachmentStorageClient; logger: Logger },
  input: Omit<RemoveAttachmentEvidenceInput, 'table'>,
): Promise<EvidenceRemoval> {
  const plan = await planEvidenceRemoval(tx, input);
  if (plan === 'purge-legacy') {
    await removeAttachmentStorageObject({
      client: deps.client,
      logger: deps.logger,
      path: input.key,
      tenantId: input.tenantId,
      fileId: input.rowId,
    });
  } else if (plan === 'keep-bytes' && input.key) {
    deps.logger.warn(
      `${ATTACHMENT_BYTES_KEPT_MARKER} id="${input.rowId}": stored key is ` +
        'owned by another record or is not the retired writer shape; bytes ' +
        'were not purged from this delete',
    );
  }
  return plan;
}
