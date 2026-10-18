import { BadGatewayException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FileCategory } from '../files/dto';
import { FileBinding, FileBindingType } from '../files/file-binding.helper';
import {
  resolveEvidenceLinks,
  SignEvidenceDownload,
} from '../files/file-evidence-links.helper';
import {
  FileIngestState,
  LEGACY_UNSCANNED_POLICY_VERSION,
} from '../files/file-ingest-state';

export const documentBinding = (documentId: string): FileBinding => ({
  entityType: FileBindingType.DOCUMENT,
  entityId: documentId,
});

/** The retired multipart writer's shape: `{tenant}/documents/{uuid}-name`. */
export const documentLegacyPrefix = (tenantId: string) =>
  `${tenantId}/documents/`;

/** The document columns a download needs. */
export interface DocumentFileRow {
  id: string;
  tenant_id: string;
  file_name: string;
  file_url: string;
}

/**
 * INV-STORAGE-006: mint the download capability for a document the caller is
 * ALREADY authorized to read — only from the usable canonical record bound to
 * this document, or (for rows written before the lifecycle) from the retired
 * writer's exact `uploads/{tenant}/documents/` object. A provider that cannot
 * sign is a dependency failure (502); anything not servable is a 404.
 */
export async function documentDownloadUrl(
  prisma: Pick<Prisma.TransactionClient, 'file_records'>,
  sign: SignEvidenceDownload,
  row: DocumentFileRow,
): Promise<string> {
  const [link] = await resolveEvidenceLinks(prisma, sign, row.tenant_id, [
    {
      locator: row.file_url,
      binding: documentBinding(row.id),
      category: FileCategory.DOCUMENT,
      fileName: row.file_name,
      legacyPrefix: documentLegacyPrefix(row.tenant_id),
    },
  ]);
  if (link.url) return link.url;
  if (
    link.ingestState === FileIngestState.USABLE ||
    link.ingestState === LEGACY_UNSCANNED_POLICY_VERSION
  ) {
    throw new BadGatewayException(
      'Document download is temporarily unavailable',
    );
  }
  if (
    link.ingestState === FileIngestState.QUARANTINED ||
    link.ingestState === FileIngestState.SCAN_PENDING
  ) {
    throw new DomainException(
      ErrorCode.FILE_NOT_READY,
      'The document is still being checked; retry shortly',
      { retryable: true },
    );
  }
  throw new NotFoundException('Document file not available');
}
