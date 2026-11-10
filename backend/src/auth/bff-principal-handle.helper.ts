import { UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { hasValidatedBffPrincipal } from './bff-request-intake.guard';
import type { BffWebSessionRuntime } from './bff-web-session.runtime';

/**
 * The opaque session handle of an authenticated BFF request. Only a principal
 * that this exact request's intake validated may act; a bare cookie is not enough.
 */
export function principalHandle(
  runtime: BffWebSessionRuntime,
  req: Request,
): string {
  if (!hasValidatedBffPrincipal(req)) throw new UnauthorizedException();
  const handle = runtime.policy.sessionHandle(req);
  if (handle === null) throw new UnauthorizedException();
  return handle;
}
