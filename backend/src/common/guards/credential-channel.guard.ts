import {
  Injectable,
  Logger,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { hasSessionCookie } from '../../auth/bff-http-policy.helper';
import { hasValidatedBffPrincipal } from '../../auth/bff-request-intake.guard';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import type { SurfaceContractFinding } from '../graph-surface-contracts-policy-helper';
import {
  evaluateOperationChannel,
  type CredentialChannel,
  type OperationChannelCatalogue,
  type VerifiedCredentials,
} from '../surface-credential-paths.helper';
import { preprincipalUnavailable } from './preprincipal-unavailable.helper';
import { CREDENTIAL_CHANNELS_KEY } from './credential-channel.decorator';

type ChannelRequest = {
  headers: Record<string, string | string[] | undefined>;
  user?: unknown;
};

type PresentedCredentials = {
  sessionCookiePresent: boolean;
  bearerPresent: boolean;
};

/**
 * Presence of credential material only; presence never admits anything. The
 * single source of "portal cookie present" and "Authorization present" for the
 * intake gate's ambiguity refusal and this guard (review F5).
 */
export function presentedCredentials(
  request: Pick<ChannelRequest, 'headers'>,
): PresentedCredentials {
  const sessionCookiePresent = hasSessionCookie(request.headers.cookie);
  // Any Authorization header is non-cookie credential material (Bearer path).
  const bearerPresent = request.headers.authorization !== undefined;
  return { sessionCookiePresent, bearerPresent };
}

/**
 * Feature 35 FR-010 / US-35.3 (ADR-005 item 6; ADR-007-A7). Global guard,
 * registered in AppModule directly after BffIntakeGate.
 *
 * - An operation without @CredentialChannels metadata keeps today's
 *   behaviour; no entry is invented here.
 * - The channel is never read from a header, query, claim or payload (no
 *   `X-Credential-Channel`-style input exists). Admission of a channel is
 *   decided only by what the authentication layer verified: the BFF intake
 *   principal (hasValidatedBffPrincipal) here, and the per-route Bearer guard
 *   downstream.
 * - Refusal is computed from presented credential material, which is
 *   fail-closed, before any handler or business effect:
 *   - cookie plus Bearer: 403 AUTH.CREDENTIAL.MIXED, "refused as ambiguous
 *     first" (ADR-005; ADR-007 RELEASE-AUTH-AC-006);
 *   - a Bearer and no portal cookie on an operation that names only
 *     BFF_SESSION: the registered 503 RELEASE_AUTHORITY_UNAVAILABLE, "denied
 *     at stage two, before the handler, with the registered 503" (ADR-007
 *     §7 and RELEASE-AUTH-AC-006). The body is the one the release-authority
 *     gate gives a disabled or uncatalogued operation, so the answer does not
 *     say whether the operation exists, is disabled or is admitted;
 *   - a portal cookie on an operation that does not name BFF_SESSION: 403
 *     AUTH.CREDENTIAL.CHANNEL_NOT_ADMITTED (no ADR sentence names another
 *     answer for this case).
 * - A request with no credential material at all passes untouched: the
 *   anonymous login ceremony and downstream 401 handling own that case. This
 *   pass is NOT sign-in's stage-two channel term: ADR-007 §7 meets that term
 *   "by the channel of the session it issues, which is `BFF_SESSION` only".
 */
@Injectable()
export class CredentialChannelGuard implements CanActivate {
  private readonly logger = new Logger(CredentialChannelGuard.name);

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const channels = this.reflector.getAllAndOverride<
      readonly CredentialChannel[] | undefined
    >(CREDENTIAL_CHANNELS_KEY, [context.getHandler(), context.getClass()]);
    if (!channels || channels.length === 0) return true;

    const operationId = `${context.getClass().name}.${context.getHandler().name}`;
    const catalogue: OperationChannelCatalogue = new Map([
      [operationId, channels],
    ]);
    const request = context.switchToHttp().getRequest<ChannelRequest>();
    const presented = presentedCredentials(request);
    if (!presented.sessionCookiePresent && !presented.bearerPresent) {
      return true;
    }

    // Refusal projection: presented material is treated as its own channel
    // ONLY to compute a refusal. A pass here admits nothing by itself.
    const refusal = evaluateOperationChannel(
      operationId,
      {
        ...presented,
        sessionCookieVerified: presented.sessionCookiePresent,
        bearerVerified: presented.bearerPresent,
      },
      catalogue,
    );
    if (!refusal.admitted)
      this.refuse(operationId, presented, refusal.findings);

    // Verified confirmation: where intake already verified the BFF principal,
    // the verified channel itself must be admitted by the entry.
    if (hasValidatedBffPrincipal(request)) {
      const verified: VerifiedCredentials = {
        ...presented,
        sessionCookieVerified: true,
        bearerVerified: false,
      };
      const confirmed = evaluateOperationChannel(
        operationId,
        verified,
        catalogue,
      );
      if (!confirmed.admitted)
        this.refuse(operationId, presented, confirmed.findings);
    }
    return true;
  }

  private refuse(
    operationId: string,
    presented: PresentedCredentials,
    findings: readonly SurfaceContractFinding[],
  ): never {
    const mixed = findings.some((f) => f.reason === 'credential_mixed');
    // Bearer alone reaches a refusal only on an operation that does not name
    // BEARER, i.e. one that names only BFF_SESSION (ADR-007 AC-006).
    const bearerAlone =
      !mixed && presented.bearerPresent && !presented.sessionCookiePresent;
    const reason = mixed
      ? 'credential_mixed'
      : bearerAlone
        ? 'bearer_on_portal_only'
        : 'credential_channel_not_admitted';
    // Reason and code-level operation name only: no principal, tenant, token,
    // cookie, request id or payload is logged (CLAUDE.md rule 8).
    this.logger.warn(`credential channel refused: ${reason} op=${operationId}`);
    if (bearerAlone)
      throw preprincipalUnavailable('credential_channel_refused');
    throw new DomainException(
      mixed
        ? ErrorCode.AUTH_CREDENTIAL_MIXED
        : ErrorCode.AUTH_CREDENTIAL_CHANNEL_NOT_ADMITTED,
      'This operation does not admit the presented credential channel',
      { retryable: false },
    );
  }
}
