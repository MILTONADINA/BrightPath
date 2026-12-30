import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { ALLOW_PASSWORD_CHANGE_KEY } from '../auth/allow-password-change.decorator';
import { ALLOW_WITHOUT_MFA_KEY } from '../auth/allow-without-mfa.decorator';
import {
  requireTrialWrite,
  type TrialAccess,
} from '../tenancy-lifecycle/trial-lifecycle-state.helper';
import {
  ALLOW_WHILE_READ_ONLY_KEY,
  SCHOOL_DATA_EXPORT_KEY,
} from './school-standing.decorator';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
/** Own session, factor and password ceremonies are not writes of the school. */
const EXEMPT_KEYS = [
  ALLOW_WHILE_READ_ONLY_KEY,
  SCHOOL_DATA_EXPORT_KEY,
  ALLOW_WITHOUT_MFA_KEY,
  ALLOW_PASSWORD_CHANGE_KEY,
];

/** INV-AUTHZ-555: a read-only school keeps its reads and exports; any other
 * write throws 402. */
export function requireStandingWrite(
  reflector: Reflector,
  context: ExecutionContext,
  access: TrialAccess,
  at: Date,
): void {
  const { method } = context.switchToHttp().getRequest<{ method: string }>();
  const targets = [context.getHandler(), context.getClass()];
  const exempt = EXEMPT_KEYS.some((key) =>
    reflector.getAllAndOverride<boolean>(key, targets),
  );
  if (!SAFE_METHODS.has(method) && !exempt) requireTrialWrite(access, at);
}
