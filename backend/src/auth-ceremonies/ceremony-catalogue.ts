import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Closed catalogue of feature-05 ceremony rows (features/feature-05-auth-ceremonies.md).
 * An id not listed here is not a ceremony and is denied.
 */
export const CEREMONY_ROW_IDS = [
  'BP-IDENTITY-PASSWORD-001',
  'BP-IDENTITY-RECOVERY-001',
  'BP-IDENTITY-MFA-001',
  'BP-IDENTITY-OAUTH-001',
  'BP-IDENTITY-PASSKEY-001',
  'BP-IDENTITY-LINK-001',
  'BP-IDENTITY-UNLINK-001',
  'BP-IDENTITY-REPAIR-001',
  'BP-APPLICATION-SUBMIT-001',
  'BP-SUPPORT-EXCEPTIONAL-ACCESS-001',
] as const;

export type CeremonyRowId = (typeof CEREMONY_ROW_IDS)[number];

export const FIRST_SCHOOL_PORTAL_V1 = 'FIRST_SCHOOL_PORTAL_V1';

/**
 * Rows FIRST_SCHOOL_PORTAL_V1 may admit (spec Assumptions; LB-05, LB-06-F08).
 * OAuth, passkey, link, unlink, repair, application submit and support
 * impersonation are never admitted in release 1 (O-05-1, O-05-2, FR-016).
 */
const PROFILE_CANDIDATE_ROWS: Readonly<Record<string, ReadonlySet<string>>> = {
  [FIRST_SCHOOL_PORTAL_V1]: new Set<string>([
    'BP-IDENTITY-PASSWORD-001',
    'BP-IDENTITY-RECOVERY-001',
    'BP-IDENTITY-MFA-001',
  ]),
};

type Env = Readonly<Record<string, string | undefined>>;

/**
 * Rollout gating: a candidate row ships only with BFF_WEB_SESSION_ENABLED=true
 * and BFF_CEREMONIES_ENABLED=true; anything else (unset, 'false', a typo) keeps
 * it disabled. The flags never add a row that the profile does not list.
 */
export function ceremonyFlagsOn(env: Env): boolean {
  return (
    env.BFF_WEB_SESSION_ENABLED === 'true' &&
    env.BFF_CEREMONIES_ENABLED === 'true'
  );
}

export function isCeremonyRowAdmitted(
  row: string | undefined,
  env: Env = process.env,
  profile: string = FIRST_SCHOOL_PORTAL_V1,
): boolean {
  if (row === undefined) return false;
  if (!(CEREMONY_ROW_IDS as readonly string[]).includes(row)) return false;
  if (!(PROFILE_CANDIDATE_ROWS[profile]?.has(row) ?? false)) return false;
  return ceremonyFlagsOn(env);
}

/**
 * The single registered disabled-operation response (O-53-4, DC-5). Details
 * carry only the catalogue row id, never request, subject or contact data, and
 * never hint at a fallback ceremony (no SMS/email offer).
 */
export function ceremonyOperationDisabledError(
  row: string | undefined,
): DomainException {
  return new DomainException(
    ErrorCode.RELEASE_OPERATION_DISABLED,
    'This operation is not enabled in the active release profile.',
    { operation: row ?? null },
  );
}
