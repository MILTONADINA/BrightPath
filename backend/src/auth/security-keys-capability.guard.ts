import {
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { SecurityKeysCapability } from '../common/capabilities/security-keys-supply-chain.capabilities';
import type { AuthenticatedRequest } from './authenticated-request.interface';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  operatorPrincipal,
  requireCapability,
} from './security-keys-supply-chain.helper';

export const SECURITY_KEYS_CAPABILITY_KEY = 'security-keys:capability';

/** Names the catalogue capability a handler needs before its body is read. */
export const RequiresSecurityKeysCapability = (
  capability: SecurityKeysCapability,
) => SetMetadata(SECURITY_KEYS_CAPABILITY_KEY, capability);

function capabilityDenied(): DomainException {
  return new DomainException(
    ErrorCode.SECURITY_CAPABILITY_DENIED,
    'Not permitted',
  );
}

/**
 * INV-AUTHZ-153: authority is decided in a guard, which Nest runs BEFORE the
 * global ValidationPipe, so an unauthorized caller gets the capability refusal
 * (SECURITY.CAPABILITY.DENIED) and never a 400 that names the DTO fields. The
 * service keeps its own check as defence in depth. A handler that forgets the
 * metadata is refused (deny by default).
 */
@Injectable()
export class SecurityKeysCapabilityGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const capability = this.reflector.get<SecurityKeysCapability | undefined>(
      SECURITY_KEYS_CAPABILITY_KEY,
      context.getHandler(),
    );
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const principal = operatorPrincipal(req);
    if (!capability) throw capabilityDenied();
    requireCapability(principal, capability);
    return true;
  }
}
