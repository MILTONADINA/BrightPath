import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

/**
 * Feature 58 offline scan-intent server contract (FR-013, FR-014). Pure.
 *
 * A scan is a typed, bounded, allowlisted intent; on replay the server
 * revalidates current custody and returns one result per item. A scan is an
 * identity hint and never ownership, custody, location or stock authority.
 */
export const SCAN_BATCH_MAX_ITEMS = 100;
export const SCAN_BATCH_MAX_BYTES = 20 * 1024;
export const SUPPORTED_SCAN_SCHEMA_VERSIONS: readonly number[] = Object.freeze([
  1,
]);

export type ScanResultCode =
  | 'APPLIED'
  | 'DUPLICATE'
  | 'CONFLICT'
  | 'STALE_CUSTODY'
  | 'UNSUPPORTED_VERSION';

/** Keys that must never travel in an offline payload (no secrets, no scope). */
const FORBIDDEN_KEY =
  /^(tenant_?id|token|access_?token|refresh_?token|password|secret|credential|credentials|authorization|api_?key|cookie|session)$/i;

export function findForbiddenKeys(value: unknown, path = ''): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((v, i) => findForbiddenKeys(v, `${path}[${i}]`));
  }
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).flatMap(
      ([key, v]) => [
        ...(FORBIDDEN_KEY.test(key) ? [`${path}.${key}`] : []),
        ...findForbiddenKeys(v, `${path}.${key}`),
      ],
    );
  }
  return [];
}

/** Whole-batch bounds: over the cap is 413 with no partial effect. */
export function assertScanBatchBounds(body: unknown, itemCount: number): void {
  const bytes = Buffer.byteLength(JSON.stringify(body ?? null), 'utf8');
  if (itemCount > SCAN_BATCH_MAX_ITEMS || bytes > SCAN_BATCH_MAX_BYTES) {
    throw new DomainException(
      ErrorCode.ASSET_SCAN_BATCH_TOO_LARGE,
      `A scan batch carries at most ${SCAN_BATCH_MAX_ITEMS} items and ${SCAN_BATCH_MAX_BYTES} bytes.`,
    );
  }
  const forbidden = findForbiddenKeys(body);
  if (forbidden.length > 0) {
    throw new DomainException(
      ErrorCode.ASSET_SCAN_PAYLOAD_FORBIDDEN,
      'The scan payload carries a forbidden field.',
      { count: forbidden.length },
    );
  }
}

export interface ScanItem {
  schemaVersion: number;
  principalId: string;
  deviceId: string;
  deviceSequence: number;
  assetId?: string | null;
  identityHint: string;
  baseVersion: number;
  quantity: string;
  unit: string;
  capturedAt: string;
}

export interface CurrentCustody {
  id: string;
  custody_version: number;
  status: string | null;
  barcode: string | null;
}

export type ItemDecision = {
  result: ScanResultCode;
  reason: string | null;
  currentVersion?: number;
};

/** Checks that need no database: schema version and principal binding. */
export function precheckItem(
  item: ScanItem,
  actorId: string,
): ItemDecision | null {
  if (!SUPPORTED_SCAN_SCHEMA_VERSIONS.includes(item.schemaVersion)) {
    return { result: 'UNSUPPORTED_VERSION', reason: 'SCHEMA_VERSION' };
  }
  if (item.principalId !== actorId) {
    return { result: 'CONFLICT', reason: 'PRINCIPAL_MISMATCH' };
  }
  return null;
}

/**
 * Revalidates the intent against current custody. APPLIED records only the
 * observation; it never changes custody, location, ownership or balance.
 */
export function revalidateItem(
  item: ScanItem,
  matches: CurrentCustody[],
  scannerEnabled: boolean,
): ItemDecision {
  if (matches.length !== 1) {
    return {
      result: 'CONFLICT',
      reason: matches.length ? 'AMBIGUOUS_IDENTITY' : 'UNKNOWN_IDENTITY',
    };
  }
  const asset = matches[0];
  if (item.assetId && item.assetId !== asset.id) {
    return { result: 'CONFLICT', reason: 'IDENTITY_MISMATCH' };
  }
  if (!scannerEnabled)
    return { result: 'CONFLICT', reason: 'CLASS_INPUTS_MISSING' };
  if (asset.status === 'disposed')
    return { result: 'CONFLICT', reason: 'DISPOSED' };
  if (asset.custody_version !== item.baseVersion) {
    return {
      result: 'STALE_CUSTODY',
      reason: null,
      currentVersion: asset.custody_version,
    };
  }
  return {
    result: 'APPLIED',
    reason: null,
    currentVersion: asset.custody_version,
  };
}

/** Same (device, sequence) with the same digest is a duplicate, else a conflict. */
export function duplicateDecision(
  storedDigest: string,
  digest: string,
): ItemDecision {
  return storedDigest === digest
    ? { result: 'DUPLICATE', reason: null }
    : { result: 'CONFLICT', reason: 'SEQUENCE_REUSED' };
}

export const SCAN_AUDIT: Record<ScanResultCode, string> = {
  APPLIED: 'asset.scan.applied',
  DUPLICATE: 'asset.scan.duplicate',
  CONFLICT: 'asset.scan.conflict',
  STALE_CUSTODY: 'asset.scan.conflict',
  UNSUPPORTED_VERSION: 'asset.scan.conflict',
};
