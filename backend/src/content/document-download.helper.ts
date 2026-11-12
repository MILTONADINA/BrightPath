import { BadGatewayException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException, ErrorCode } from '../common/errors';
import { recordDocumentAccess } from './document-access-log.helper';

const SIGNED_DOWNLOAD_TTL_SECONDS = 3600;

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
    return { bucket, path };
  } catch {
    throw new BadGatewayException('Document storage reference is invalid');
  }
}

/** Mint a non-empty signed URL or surface the storage dependency failure. */
async function signStorageObject(
  supabase: SupabaseService,
  object: StorageObject,
): Promise<string> {
  try {
    const { data, error } = await supabase
      .getClient()
      .storage.from(object.bucket)
      .createSignedUrl(object.path, SIGNED_DOWNLOAD_TTL_SECONDS);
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

/**
 * FR-011 (BP-EXPORT-DOWNLOAD-001): release a document's byte capability only after
 * its disclosure receipt is committed. The caller has already run the tenant and
 * access check (ownedDoc + assertDocumentAccess); this helper then:
 *
 * 1. validates the storage reference (pure, no disclosure, no receipt);
 * 2. writes the tenant-scoped 'downloaded' receipt — if it cannot be retained the
 *    retrieval fails with DOCUMENT_DISCLOSURE_RECEIPT_UNAVAILABLE and NO signed URL
 *    is minted;
 * 3. only then mints the 3600 s signed URL.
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
  return signStorageObject(supabase, object);
}
