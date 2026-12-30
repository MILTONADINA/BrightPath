import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { ceremonyOperationDisabledError } from './ceremony-catalogue';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * FR-002 / FR-012 (BP-BLUEPRINT-0042-R01, BP-BLUEPRINT-0148-R02, SECURITY_SPEC
 * 1.6): the legacy BrightPath TOTP seed and backup-code verifier routes
 * (/security/2fa/*, /security/mfa/:userId/*, /security/mfa/methods/:mfaId*)
 * write quarantined credential
 * material. Every unsafe request to them is denied with the single
 * RELEASE.OPERATION.DISABLED response; it is bound to no catalogue row, so no
 * profile or flag can admit it. Provider-owned factors are served by
 * /auth/mfa/* (MfaCeremonyController). Safe (read-only status) requests pass.
 *
 * List it FIRST in @UseGuards so no credential guard or DTO pipe runs.
 */
@Injectable()
export class LegacyCredentialWriteGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(String(req.method).toUpperCase())) return true;
    throw ceremonyOperationDisabledError(undefined);
  }
}
