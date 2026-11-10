import {
  applyDecorators,
  Inject,
  Injectable,
  Logger,
  Optional,
  SetMetadata,
  UseGuards,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  assertCredentialChannelManifest,
  decideCredentialChannel,
  deriveCredentialChannel,
  FIRST_SCHOOL_PORTAL_V1_CHANNEL_MANIFEST,
  type CredentialChannelManifest,
} from './credential-channel';

export const CREDENTIAL_CHANNEL_OPERATION_KEY = 'credentialChannelOperation';
export const CREDENTIAL_CHANNEL_MANIFEST = 'CREDENTIAL_CHANNEL_MANIFEST';

/**
 * Feature 42 FR-004 stage-two credential-channel admission.
 *
 * Must run AFTER the route's authentication guard (it reads the authenticated
 * principal the auth layer placed on the request). Behaviour:
 *   - operation not in the manifest: no opinion here (stage one,
 *     ReleaseAdmissionGuard, owns admission of unlisted operations);
 *   - enabled operation, channel not served (e.g. BEARER on a BFF_SESSION-only
 *     V1 operation): 503 RELEASE.AUTHORITY.UNAVAILABLE before any handler,
 *     tenant or resource work, audited by reason only.
 */
@Injectable()
export class CredentialChannelGuard implements CanActivate {
  private readonly logger = new Logger(CredentialChannelGuard.name);
  private readonly manifest: CredentialChannelManifest;

  constructor(
    private readonly reflector: Reflector,
    @Optional()
    @Inject(CREDENTIAL_CHANNEL_MANIFEST)
    manifest?: CredentialChannelManifest,
  ) {
    this.manifest = assertCredentialChannelManifest(
      manifest ?? FIRST_SCHOOL_PORTAL_V1_CHANNEL_MANIFEST,
    );
  }

  canActivate(context: ExecutionContext): boolean {
    const operationId = this.reflector.getAllAndOverride<string | undefined>(
      CREDENTIAL_CHANNEL_OPERATION_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!operationId) return true;
    const request = context.switchToHttp().getRequest<{ user?: unknown }>();
    const decision = decideCredentialChannel(
      this.manifest,
      operationId,
      deriveCredentialChannel(request),
    );
    if (decision.admitted || decision.reason === 'NOT_ENABLED') return true;
    // Reason code only: no principal, tenant or payload in the log line.
    this.logger.warn(`credential_mode.rejected reason=${decision.reason}`);
    throw new DomainException(
      ErrorCode.RELEASE_AUTHORITY_UNAVAILABLE,
      'This BrightPath release is not authorized to serve this request.',
    );
  }
}

/** Names the catalogue operation and applies the stage-two channel guard. */
export const CredentialChannelOperation = (operationId: string) =>
  applyDecorators(
    SetMetadata(CREDENTIAL_CHANNEL_OPERATION_KEY, operationId),
    UseGuards(CredentialChannelGuard),
  );
