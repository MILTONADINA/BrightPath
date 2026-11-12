import {
  Injectable,
  Logger,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { BFF_COOKIE } from '../../auth/bff-http-policy.helper';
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
import { CREDENTIAL_CHANNELS_KEY } from './credential-channel.decorator';

type ChannelRequest = Pick<Request, 'headers'> & { user?: unknown };

/** Presence of credential material only; presence never admits anything. */
export function presentedCredentials(request: ChannelRequest): {
  sessionCookiePresent: boolean;
  bearerPresent: boolean;
} {
  const cookie = request.headers.cookie;
  const sessionCookiePresent =
    typeof cookie === 'string' &&
    cookie
      .split(';')
      .some((part) => part.split('=')[0]?.trim() === BFF_COOKIE);
  // Any Authorization header is non-cookie credential material (Bearer path).
  const bearerPresent = request.headers.authorization !== undefined;
  return { sessionCookiePresent, bearerPresent };
}

/**
 * Feature 35 FR-010 / US-35.3 (ADR-005 item 6; ADR-007-A7). Global guard,
 * registered in AppModule directly after BffIntakeGate.
 *
 * - An operation without @CredentialChannels metadata keeps today's
 *   behaviour. OPEN: the per-operation catalogue is ADR-007 (Proposed); until
 *   it is accepted no entry is invented here.
 * - The channel is never read from a header, query, claim or payload (no
 *   `X-Credential-Channel`-style input exists). Admission of a channel is
 *   decided only by what the authentication layer verified: the BFF intake
 *   principal (hasValidatedBffPrincipal) here, and the per-route Bearer guard
 *   downstream.
 * - Refusal is computed from presented credential material, which is
 *   fail-closed: a Bearer (verified or not) to a BFF_SESSION-only operation,
 *   or a cookie plus Bearer, is refused before any handler or business effect.
 * - A request with no credential material at all passes untouched: the
 *   anonymous login ceremony and downstream 401 handling own that case.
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
    if (!refusal.admitted) this.refuse(operationId, refusal.findings);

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
      if (!confirmed.admitted) this.refuse(operationId, confirmed.findings);
    }
    return true;
  }

  private refuse(
    operationId: string,
    findings: readonly SurfaceContractFinding[],
  ): never {
    const mixed = findings.some((f) => f.reason === 'credential_mixed');
    // Reason and code-level operation name only: no principal, tenant, token,
    // cookie, request id or payload is logged (CLAUDE.md rule 8).
    this.logger.warn(
      `credential channel refused: ${mixed ? 'credential_mixed' : 'credential_channel_not_admitted'} op=${operationId}`,
    );
    throw new DomainException(
      mixed
        ? ErrorCode.AUTH_CREDENTIAL_MIXED
        : ErrorCode.AUTH_CREDENTIAL_CHANNEL_NOT_ADMITTED,
      'This operation does not admit the presented credential channel',
      { retryable: false },
    );
  }
}
