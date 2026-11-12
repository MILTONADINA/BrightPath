import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  LMS_CAPABILITY_METADATA_KEY,
  type LmsCapability,
} from '../common/capabilities/lms-content.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import { loadEnabledLmsCapabilities } from './lms-content-config.helper';

/** Declares which separately-enabled LMS capability a controller or route needs. */
export const RequireLmsCapability = (capability: LmsCapability) =>
  SetMetadata(LMS_CAPABILITY_METADATA_KEY, capability);

interface CapabilityRequest {
  user?: { tenant_id?: string | null };
  tenantId?: string | null;
}

/**
 * US-66.1 / FR-001 / FR-002: every LMS operation answers the single registered
 * disabled-operation response (404 RELEASE.OPERATION.DISABLED) unless the
 * release-profile projection enables ITS capability for the caller's tenant. No
 * row means disabled; holding one capability never enables another, and the
 * institution taxonomy is never consulted. Runs after authentication and before
 * any domain read; a denial is logged without identifiers or payload.
 */
@Injectable()
export class LmsCapabilityGuard implements CanActivate {
  private readonly logger = new Logger(LmsCapabilityGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const capability = this.reflector.getAllAndOverride<
      LmsCapability | undefined
    >(LMS_CAPABILITY_METADATA_KEY, [context.getHandler(), context.getClass()]);
    const request = context.switchToHttp().getRequest<CapabilityRequest>();
    const tenantId = request.user?.tenant_id ?? request.tenantId ?? null;
    const enabled =
      capability && tenantId
        ? await loadEnabledLmsCapabilities(this.prisma, tenantId, null)
        : [];
    if (capability && enabled.includes(capability)) return true;
    this.logger.warn(
      `lms capability denied: ${capability ?? 'undeclared'} not enabled`,
    );
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is not available.',
    );
  }
}
