import { applyDecorators } from '@nestjs/common';
import { ApiCookieAuth, ApiExtension, ApiResponse } from '@nestjs/swagger';

const DESCRIPTIONS: Readonly<Record<number, string>> = Object.freeze({
  400: 'Body failed validation, or the password was rejected',
  401: 'No valid session cookie, link or credential',
  403: 'Request refused by the web-session policy (Origin, Fetch Metadata or CSRF) or the invitation is unavailable',
  409: 'The account already exists for this invitation',
  429: 'Throttled, or password verification is locked',
  503: 'Sign-in is disabled, or the identity provider or store is unavailable',
});

/** Statuses a public (security-less) OpenAPI operation must not document. */
const AUTH_FAILURE_STATUSES: ReadonlySet<number> = new Set([401, 403]);

/**
 * INV-SEC-030 / ADR-005: publishes the refusals the portal session routes can
 * answer. Pre-session operations carry 401/403 in an extension so clients do
 * not interpret invalid credentials as an expired authenticated session.
 */
export function ApiBffErrors(...statuses: readonly number[]) {
  const unique = [...new Set(statuses)].sort((a, b) => a - b);
  const refusals = unique.filter((s) => AUTH_FAILURE_STATUSES.has(s));
  return applyDecorators(
    ...unique
      .filter((status) => !AUTH_FAILURE_STATUSES.has(status))
      .map((status) =>
        ApiResponse({ status, description: DESCRIPTIONS[status] }),
      ),
    ...(refusals.length
      ? [ApiExtension('x-bff-auth-refusal-statuses', refusals)]
      : []),
  );
}

/** Session-bound operations declare their opaque cookie and ordinary refusals. */
export function ApiBffSessionErrors(...statuses: readonly number[]) {
  return applyDecorators(
    ApiCookieAuth('bff-session'),
    ...[...new Set(statuses)]
      .sort((a, b) => a - b)
      .map((status) =>
        ApiResponse({ status, description: DESCRIPTIONS[status] }),
      ),
  );
}
