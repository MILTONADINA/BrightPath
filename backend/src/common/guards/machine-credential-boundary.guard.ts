import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';
import { hasSessionCookie } from '../../auth/bff-http-policy.helper';
import { AuthHookSecretGuard } from '../../auth/auth-hook-secret.guard';
import { classifyMachineRequest } from '../machine-route.helper';
import { machineRefused } from '../machine-refusal.helper';
import { CronSecretGuard } from './cron-secret.guard';
import { ServiceRoleBearerGuard } from './service-role-bearer.guard';

/** Owns credential intake only; every release/operation and receiver guard still runs. */
@Injectable()
export class MachineCredentialBoundaryGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') return true;
    const kind = classifyMachineRequest(context);
    if (!kind) return true;
    const req = context.switchToHttp().getRequest<Request>();
    const hasSession = hasSessionCookie(req.headers.cookie);
    const authorizationCount = (req.rawHeaders ?? []).filter(
      (value, index) =>
        index % 2 === 0 && value.toLowerCase() === 'authorization',
    ).length;
    if (
      hasSession ||
      authorizationCount > 1 ||
      Array.isArray(req.headers.authorization)
    )
      throw machineRefused();
    // Authenticate shared-secret routes before user-session policy resolution.
    // Release admission still precedes this guard; these checks create no principal.
    if (kind === 'cron') return new CronSecretGuard().canActivate(context);
    if (kind === 'service-role')
      return new ServiceRoleBearerGuard().canActivate(context);
    if (kind === 'auth-hook')
      return new AuthHookSecretGuard().canActivate(context);
    // Provider receivers own their raw-byte signature and server-derived scope.
    // An Authorization header here belongs to that provider, never to Passport.
    return true;
  }
}
