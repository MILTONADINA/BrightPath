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
  catalogueOperationIdFor,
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
 * Registered as a global APP_GUARD directly after BffIntakeGate (the global
 * authentication stage) and before the throttler, subscription, password and
 * MFA guards, so it runs before every route guard and handler. At that point
 * only the BFF intake can have established a principal; a native Bearer token
 * is validated later by the route's SupabaseGuard. For an enabled operation
 * that serves BFF_SESSION only, a request the BFF intake did not authenticate
 * (Bearer or anonymous) is therefore refused here with the registered 503
 * before any Bearer validation, tenant resolution or handler work. The
 * `@CredentialChannelOperation` route decorator re-applies the same guard
 * after route authentication (idempotent). Behaviour:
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
    const request = context.switchToHttp().getRequest<{
      user?: unknown;
      method?: unknown;
      baseUrl?: unknown;
      route?: { path?: unknown };
    }>();
    const operationId =
      this.reflector.getAllAndOverride<string | undefined>(
        CREDENTIAL_CHANNEL_OPERATION_KEY,
        [context.getHandler(), context.getClass()],
      ) ?? catalogueOperationIdFor(request);
    if (!operationId) return true;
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
