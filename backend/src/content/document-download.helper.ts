import { BadGatewayException, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import type { AppRole } from '../auth/app-roles';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SECURITY_CONTENT_SIGNALS } from '../common/security-content/security-content.signals';
import { assertDocumentAccess } from './documents-access';
import { recordDocumentAccess } from './document-access-log.helper';
import { deriveSafeName } from './documents-upload-admission.helper';
import { DOCUMENT_SELECT } from './documents.mapper';

const SIGNED_DOWNLOAD_TTL_SECONDS = 3600;
const logger = new Logger('DocumentDownload');

function storageObject(fileUrl: string): { bucket: string; path: string } {
  try {
    const marker = '/object/public/';
    const index = fileUrl.indexOf(marker);
    if (index === -1) throw new Error('missing public-object marker');
    const rest = fileUrl.slice(index + marker.length);
    const slash = rest.indexOf('/');
    if (slash === -1) throw new Error('missing object path');
    const bucket = rest.slice(0, slash);
    const path = decodeURIComponent(rest.slice(slash + 1).split('?')[0]);
    if (!bucket || !path) throw new Error('empty bucket or object path');
    return { bucket, path };
  } catch {
    throw new BadGatewayException('Document storage reference is invalid');
  }
}

/**
 * Mint a non-empty signed URL or surface the storage dependency failure.
 *
 * Feature 79 FR-004/FR-007: the provider is asked for an ATTACHMENT download
 * under the stored safe name (`download` option), so the bytes are served with
 * `Content-Disposition: attachment` and never preview inline in the portal.
 */
export async function signedDocumentUrl(
  supabase: SupabaseService,
  fileUrl: string,
  downloadName: string,
): Promise<string> {
  const object = storageObject(fileUrl);
  try {
    const { data, error } = await supabase
      .getClient()
      .storage.from(object.bucket)
      .createSignedUrl(object.path, SIGNED_DOWNLOAD_TTL_SECONDS, {
        download: downloadName,
      });
    if (error || !data?.signedUrl) {
      throw new Error(error?.message ?? 'provider returned no signed URL');
    }
    return data.signedUrl;
  } catch {
    throw new BadGatewayException(
      'Document download is temporarily unavailable',
    );
  }
}

/** Lifecycle states that may be served. NULL = legacy / type-admitted row. */
const SERVABLE_LIFECYCLE = new Set<string | null>([null, 'scanned_usable']);

/**
 * FILE_NOT_USABLE (409) for a quarantined, rejected, reserved or unknown
 * lifecycle state: deny by default; only the servable set passes.
 */
export function assertDownloadUsable(lifecycleState: string | null | undefined): void {
  const state = lifecycleState ?? null;
  if (SERVABLE_LIFECYCLE.has(state)) return;
  const rejected = state === 'rejected';
  logger.warn(
    JSON.stringify({
      event: rejected
        ? SECURITY_CONTENT_SIGNALS.fileRejected
        : SECURITY_CONTENT_SIGNALS.fileQuarantined,
      reason: 'download_refused',
    }),
  );
  throw new DomainException(
    ErrorCode.SECURITY_FILE_NOT_USABLE,
    rejected ? 'This file type is not allowed' : 'Awaiting safety check',
    { lifecycle_state: rejected ? 'rejected' : 'quarantined' },
  );
}

/** Attachment name: the stored safe_name, else re-derived from file_name. */
export function downloadNameFor(row: {
  safe_name?: string | null;
  file_name: string;
}): string {
  return row.safe_name && row.safe_name.trim() !== ''
    ? deriveSafeName(row.safe_name)
    : deriveSafeName(row.file_name);
}

export interface DocumentDownloadArgs {
  tenantId: string;
  userId: string;
  id: string;
  roles?: readonly AppRole[];
}

/**
 * GET /documents/:id/download. Tenant-predicated read (documents carries no
 * organization_id column), confidentiality gate BEFORE the lifecycle answer so
 * a 409 never reveals a document the caller may not read, then a short-lived
 * attachment URL and the access-log row. No caller-supplied return/redirect
 * target exists on this route.
 */
export async function serveDocumentDownload(
  prisma: PrismaService,
  supabase: SupabaseService,
  args: DocumentDownloadArgs,
): Promise<{ url: string }> {
  const row = await prisma.documents.findFirst({
    where: { id: args.id, tenant_id: args.tenantId, deleted_at: null },
    select: { ...DOCUMENT_SELECT, lifecycle_state: true, safe_name: true },
  });
  if (!row) throw new NotFoundException('Document not found');
  assertDocumentAccess(row, args.roles, args.userId);
  assertDownloadUsable(row.lifecycle_state);
  const url = await signedDocumentUrl(supabase, row.file_url, downloadNameFor(row));
  await recordDocumentAccess(prisma, row.tenant_id, row.id, args.userId, 'downloaded');
  return { url };
}
