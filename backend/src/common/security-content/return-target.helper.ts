import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import type { RedirectAllowlistService } from './redirect-allowlist.service';

/**
 * Feature 79 FR-008 - one way to build a server-made portal return target
 * (invitation, resume, recovery link). The configured frontend origin plus a
 * fixed path is admitted through the exact `redirect_allowlist` BEFORE any
 * secret query value (token) is appended, so a refused target fails closed
 * with SECURITY.REDIRECT.NOT_ALLOWED and the `redirect.refused` signal, and an
 * empty allowlist refuses everything (deny by default).
 */
export async function admitPortalReturnTarget(
  redirects: Pick<RedirectAllowlistService, 'assertRedirectAllowed'>,
  frontendUrl: string,
  path: `/${string}`,
  now: Date = new Date(),
): Promise<string> {
  const base = (frontendUrl ?? '').trim().replace(/\/+$/, '');
  return redirects.assertRedirectAllowed(`${base}${path}`, 'portal', now);
}

/** True for the allowlist refusal (and only it), so callers never mask others. */
export function isRedirectRefusal(error: unknown): boolean {
  return (
    error instanceof DomainException &&
    error.code === ErrorCode.SECURITY_REDIRECT_NOT_ALLOWED
  );
}
