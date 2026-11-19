import { UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import type { BffWebSessionRuntime } from './bff-web-session.runtime';

/** The request's opaque portal session handle; 401 when there is none. */
export function sessionHandleOf(
  runtime: BffWebSessionRuntime,
  req: Request,
): string {
  const handle = runtime.policy.sessionHandle(req);
  if (handle === null) throw new UnauthorizedException();
  return handle;
}
