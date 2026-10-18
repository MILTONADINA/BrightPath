import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';

const DESCRIPTIONS: Readonly<Record<number, string>> = Object.freeze({
  400: 'Body failed validation, or the password was rejected',
  401: 'No valid session cookie, link or credential',
  403: 'Request refused by the web-session policy (Origin, Fetch Metadata or CSRF) or the invitation is unavailable',
  409: 'The account already exists for this invitation',
  429: 'Throttled, or password verification is locked',
  503: 'Sign-in is disabled, or the identity provider or store is unavailable',
});

/**
 * INV-SEC-030 / ADR-005: publishes the refusals the portal session routes can
 * answer, so the generated clients model them. Every statuses entry must have
 * a description above.
 */
export function ApiBffErrors(...statuses: readonly number[]) {
  return applyDecorators(
    ...[...new Set(statuses)]
      .sort((a, b) => a - b)
      .map((status) =>
        ApiResponse({ status, description: DESCRIPTIONS[status] }),
      ),
  );
}
