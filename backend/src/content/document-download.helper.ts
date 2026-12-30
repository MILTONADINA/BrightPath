import { BadGatewayException, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { DomainException, ErrorCode } from '../common/errors';
import type { AppRole } from '../auth/app-roles';
import { SECURITY_CONTENT_SIGNALS } from '../common/security-content/security-content.signals';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  assertDocumentAccess,
  documentSchoolScopeWhere,
} from './documents-access';
import { recordDocumentAccess } from './document-access-log.helper';
import { deriveSafeName } from './documents-upload-admission.helper';
import { DOCUMENT_SELECT } from './documents.mapper';
import { SIGNED_URL_MAX_TTL_SECONDS } from '../storage/signed-url-lifetime.helper';

const SIGNED_DOWNLOAD_TTL_SECONDS = SIGNED_URL_MAX_TTL_SECONDS;
const logger = new Logger('DocumentDownload');

interface StorageObject {
  bucket: string;
  path: string;
}

function storageObject(fileUrl: string): StorageObject {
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
    // SEC-014 sweep: legacy document URLs must not bypass promoted-only reads.
    if (bucket === 'uploads')
      throw new Error('mutable staging is not readable');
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
async function signStorageObject(
  supabase: SupabaseService,
  object: StorageObject,
  downloadName?: string,
): Promise<string> {
  try {
    const { data, error } = await supabase
      .getClient()
      .storage.from(object.bucket)
      .createSignedUrl(
        object.path,
        SIGNED_DOWNLOAD_TTL_SECONDS,
        downloadName ? { download: downloadName } : undefined,
      );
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

export interface DocumentDownloadTarget {
  id: string;
  tenant_id: string;
  file_url: string;
}

/** Validated storage reference plus attachment-name signing (feature 79). */
export async function signedDocumentUrl(
  supabase: SupabaseService,
  fileUrl: string,
  downloadName: string,
): Promise<string> {
  return signStorageObject(supabase, storageObject(fileUrl), downloadName);
}

/**
 * FR-011 (BP-EXPORT-DOWNLOAD-001): release a document's byte capability only after
 * its disclosure receipt is committed. The caller has already run the tenant and
 * access check (ownedDoc + assertDocumentAccess); this helper then:
 *
 * 1. validates the storage reference (pure, no disclosure, no receipt);
 * 2. writes the tenant-scoped 'downloaded' receipt — if it cannot be retained the
 *    retrieval fails with DOCUMENT_DISCLOSURE_RECEIPT_UNAVAILABLE and NO signed URL
 *    is minted;
 * 3. only then mints the bounded, one-object attachment capability.
 *
 * A signing failure after step 2 leaves a receipt for a capability that was never
 * released: the ledger may over-record an attempt but never under-records a
 * disclosure.
 */
export async function releaseDocumentDownload(
  prisma: PrismaService,
  supabase: SupabaseService,
  row: DocumentDownloadTarget,
  userId: string,
  downloadName?: string,
  beforeMint?: () => Promise<void>,
): Promise<string> {
  const object = storageObject(row.file_url);
  try {
    await recordDocumentAccess(
      prisma,
      row.tenant_id,
      row.id,
      userId,
      'downloaded',
    );
  } catch {
    throw new DomainException(
      ErrorCode.DOCUMENT_DISCLOSURE_RECEIPT_UNAVAILABLE,
      'Document download is unavailable because its access receipt could not be recorded',
    );
  }
  await beforeMint?.();
  return signStorageObject(supabase, object, downloadName);
}

/** Lifecycle states that may be served. NULL = legacy / type-admitted row. */
const SERVABLE_LIFECYCLE = new Set<string | null>([null, 'scanned_usable']);

/**
 * FILE_NOT_USABLE (409) for a quarantined, rejected, reserved or unknown
 * lifecycle state: deny by default; only the servable set passes.
 */
export function assertDownloadUsable(
  lifecycleState: string | null | undefined,
): void {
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
  /** Schools of the route-authorizing rows (INV-TENANCY-013). */
  scope?: ActorOrganizationScope;
}

/**
 * GET /documents/:id/download. Tenant- and school-predicated read (documents
 * carries no organization_id column, so a school-bound caller matches only
 * their own uploads — documentSchoolScopeWhere), confidentiality gate BEFORE the lifecycle answer so
 * a 409 never reveals a document the caller may not read, then a short-lived
 * attachment URL and the access-log row. No caller-supplied return/redirect
 * target exists on this route.
 */
async function authorizedDownloadTarget(
  prisma: PrismaService,
  args: DocumentDownloadArgs,
) {
  const row = await prisma.documents.findFirst({
    where: {
      id: args.id,
      tenant_id: args.tenantId,
      deleted_at: null,
      ...documentSchoolScopeWhere(args.scope, args.userId),
    },
    select: { ...DOCUMENT_SELECT, lifecycle_state: true, safe_name: true },
  });
  if (!row) throw new NotFoundException('Document not found');
  assertDocumentAccess(row, args.roles, args.userId);
  assertDownloadUsable(row.lifecycle_state);
  return row;
}

export async function serveDocumentDownload(
  prisma: PrismaService,
  supabase: SupabaseService,
  args: DocumentDownloadArgs,
): Promise<{ url: string }> {
  const row = await authorizedDownloadTarget(prisma, args);
  // FR-011: receipt committed before the attachment capability is minted.
  const url = await releaseDocumentDownload(
    prisma,
    supabase,
    row,
    args.userId,
    downloadNameFor(row),
    async () => {
      // Receipt persistence is asynchronous: scope, lifecycle and the exact
      // storage reference must still hold at the signing boundary.
      const current = await authorizedDownloadTarget(prisma, args);
      if (current.file_url !== row.file_url) {
        throw new NotFoundException('Document not found');
      }
    },
  );
  return { url };
}
