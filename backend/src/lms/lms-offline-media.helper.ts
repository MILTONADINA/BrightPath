import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  MediaRepresentationFacts,
  PrintRefusal,
  TransferRefusal,
} from '../common/graph-lms-offline-media-policy-helper';

interface RepresentationRow {
  id: string;
  codec: string;
  container: string;
  measured_compatible: boolean;
  decode_cost_ok: boolean;
  byte_size: bigint;
  licence_download_allowed: boolean;
  privacy_download_allowed: boolean;
  download_expires_at: Date | null;
  storage_authority_ref: string | null;
}

export function representationFacts(
  row: RepresentationRow,
): MediaRepresentationFacts {
  return {
    id: row.id,
    codec: row.codec,
    container: row.container,
    measuredCompatible: row.measured_compatible,
    decodeCostOk: row.decode_cost_ok,
    byteSize: Number(row.byte_size),
    licenceDownloadAllowed: row.licence_download_allowed,
    privacyDownloadAllowed: row.privacy_download_allowed,
    downloadExpiresAt: row.download_expires_at,
    storageAuthorityRef: row.storage_authority_ref,
  };
}

/** The approved text or transcript alternative of a material, if any. */
export function textAlternativeOf(
  rows: readonly { alternative_ref: string | null }[],
): string | null {
  const ref = rows.find(
    (r) =>
      typeof r.alternative_ref === 'string' && r.alternative_ref.trim() !== '',
  );
  return ref ? (ref.alternative_ref as string) : null;
}

export function printRefused(reason: PrintRefusal): DomainException {
  return new DomainException(
    ErrorCode.LMS_OFFLINE_PRINT_REFUSED,
    'Printing is not available for this material.',
    { reason },
  );
}

export function transferRefused(reason: TransferRefusal): DomainException {
  return new DomainException(
    reason === 'category_undeclared'
      ? ErrorCode.LMS_OFFLINE_TRANSFER_CATEGORY_UNDECLARED
      : ErrorCode.LMS_OFFLINE_TRANSFER_LIMIT_EXCEEDED,
    'This transfer is not available.',
    { reason },
  );
}
