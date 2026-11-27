import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  ASSET_JOURNEY_CAPABILITY_GRANTS,
  type AssetJourneyCapability,
} from '../../common/capabilities/asset-stock-journeys.capabilities';

/**
 * FR-010 / US-58.5: report field allowlist and identity-field denial.
 *
 * Reports return minimum-necessary columns. A caller may name extra columns
 * with `fields`; every name must be in the closed allowlist (the DTO rejects
 * anything else with 400). Identity columns need the separate
 * `asset.report.identity.view` capability. Without it the request is denied
 * with ASSET.REPORT.IDENTITY_FIELD_DENIED before any read; the field is never
 * stripped silently.
 */
export const ASSET_REPORT_STANDARD_FIELDS = [
  'assetCode',
  'assetName',
  'categoryId',
  'state',
  'condition',
  'location',
  'custodyVersion',
  'holderRef',
  'purchaseCost',
] as const;

export const ASSET_REPORT_IDENTITY_FIELDS = [
  'holderName',
  'holderEmail',
  'holderPhone',
  'staffNumber',
] as const;

export const ASSET_REPORT_FIELD_ALLOWLIST: readonly string[] = Object.freeze([
  ...ASSET_REPORT_STANDARD_FIELDS,
  ...ASSET_REPORT_IDENTITY_FIELDS,
]);

export const ASSET_REPORT_IDENTITY_CAPABILITY: AssetJourneyCapability =
  'asset.report.identity.view';

export const ASSET_REPORT_MAX_FIELDS = 20;

export function requestedIdentityFields(
  fields: readonly string[] | undefined,
): string[] {
  if (!fields || fields.length === 0) return [];
  const identity = ASSET_REPORT_IDENTITY_FIELDS as readonly string[];
  return [...new Set(fields.filter((f) => identity.includes(f)))].sort();
}

/**
 * Pure and read-free, so it runs before any domain read. OWNER-GRANT-001 is
 * undecided: no grant source lists the identity capability, so every identity
 * field is denied. Even once a grant exists the identity projection itself is
 * not specified for this release, so the denial stays until it is (open
 * question recorded), never a silent strip.
 */
export function assertReportFieldsAuthorized(
  fields: readonly string[] | undefined,
  grants: Readonly<
    Partial<Record<AssetJourneyCapability, readonly string[]>>
  > = ASSET_JOURNEY_CAPABILITY_GRANTS,
): void {
  const denied = requestedIdentityFields(fields);
  if (denied.length === 0) return;
  const roles = grants[ASSET_REPORT_IDENTITY_CAPABILITY];
  const reason =
    !roles || roles.length === 0
      ? 'NO_GRANT_SOURCE'
      : 'IDENTITY_PROJECTION_NOT_ENABLED';
  throw new DomainException(
    ErrorCode.ASSET_REPORT_IDENTITY_FIELD_DENIED,
    'An identity field was requested without the identity-view capability.',
    { fields: denied, capability: ASSET_REPORT_IDENTITY_CAPABILITY, reason },
  );
}

/** Accepts `fields=a,b` or repeated `fields=a&fields=b`. */
export function parseReportFields(value: unknown): unknown {
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((f) => f.trim())
      .filter((f) => f.length > 0);
  }
  return value;
}
