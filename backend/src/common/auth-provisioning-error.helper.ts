import { BadRequestException, Logger } from '@nestjs/common';

const logger = new Logger('AuthProvisioning');

/**
 * INV-SEC-005 — internal/provider error text MUST NOT be echoed in a response
 * body. Supabase GoTrue's `AuthError.message` is the provider's own prose: it
 * varies by version, names internal subsystems, and reflects request state back
 * to the caller. Interpolating it into a `BadRequestException` published that
 * text on a tenant-facing endpoint.
 *
 * This maps the provider failure to a STABLE, caller-safe message and keeps the
 * diagnosable part (HTTP status + error code, never the prose and never the
 * address) in the server log.
 *
 * The duplicate-account branch is deliberate, not a leak: these provisioning
 * endpoints are staff-only (ADMIN/PRINCIPAL/REGISTRAR/DIRECTOR_OF_STUDIES), the
 * caller supplied the address, and collapsing "already imported" into "try
 * again" would make a legitimate re-import indistinguishable from an outage
 * (INV-SEC-003 — a guard must not break the legitimate path).
 */
export interface AuthProvisioningError {
  message?: string;
  status?: number;
  code?: string;
}

function isAlreadyRegistered(error: AuthProvisioningError | null): boolean {
  if (!error) return false;
  if (error.code === 'email_exists' || error.code === 'user_already_exists') {
    return true;
  }
  return /already\s+(been\s+)?registered|already\s+exists/i.test(
    error.message ?? '',
  );
}

export function authProvisioningFailure(
  error: AuthProvisioningError | null | undefined,
  context: string,
): BadRequestException {
  const normalized = error ?? null;
  logger.error(
    `${context}: auth provisioning failed (status=${
      normalized?.status ?? 'unknown'
    } code=${normalized?.code ?? 'unknown'})`,
  );
  if (isAlreadyRegistered(normalized)) {
    return new BadRequestException(
      'An account already exists for this email address',
    );
  }
  return new BadRequestException(
    'Could not provision the account with the authentication provider. Please retry; if it persists, contact support.',
  );
}
