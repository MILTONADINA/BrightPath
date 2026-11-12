import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from './public.decorator';
import { ALLOW_WITHOUT_MFA_KEY } from './allow-without-mfa.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { MFA_PROOF_MODE_KEY, MfaProofMode } from './mfa-proof.decorator';
import {
  type RequestAuthorizationSnapshot,
  requestAuthorizationSnapshot,
  SnapshotUnavailableError,
} from './request-authorization-snapshot.helper';

/**
 * FR-014 pure MFA verdict over the request snapshot. Same outcomes as the
 * former per-guard reads:
 * - proof mode `first-enrollment` on the caller's own account with no verified
 *   factor stays reachable (bootstrap);
 * - any other proof mode needs the CURRENT session's proof for the caller's
 *   CURRENT verified factor version;
 * - outside proof mode, a tenant-less principal or a tenant without
 *   require_mfa passes; otherwise the same session proof is required.
 * Snapshot `assurance` is aal2 exactly when that session proof holds.
 */
export function decideMfaPolicy(
  snapshot: Pick<RequestAuthorizationSnapshot, 'subjectId' | 'principalTenantId' | 'mfa'>,
  proofMode: MfaProofMode | undefined,
  targetUserIdParam: string | undefined,
): 'allow' | 'deny' {
  const proven = !!snapshot.mfa.factor?.verifiedAtMs && snapshot.mfa.sessionProven;
  if (proofMode) {
    const targetUserId = targetUserIdParam ?? snapshot.subjectId;
    if (
      proofMode === 'first-enrollment' &&
      targetUserId === snapshot.subjectId &&
      !snapshot.mfa.factor
    ) {
      return 'allow';
    }
    return proven ? 'allow' : 'deny';
  }
  if (!snapshot.principalTenantId || !snapshot.mfa.requireMfa) return 'allow';
  return proven ? 'allow' : 'deny';
}

/**
 * MfaPolicyGuard — enforces `tenant_security_settings.require_mfa` SERVER-SIDE.
 *
 * POST /security/settings persists require_mfa and GET echoes it back, so the
 * tenant's compliance screen showed "MFA required" as an active control. It was
 * read by nothing: the only reference outside the DTO was the settings service
 * returning it to the caller that had just written it. A tenant could switch
 * mandatory MFA on and every account in it kept full API access with a password
 * alone — on the portal, the Flutter app and any direct Bearer-token caller.
 *
 * A caller in a require_mfa tenant must hold an ENABLED and VERIFIED second
 * factor and must have completed a challenge in the CURRENT Supabase session.
 * Historical enrollment is not proof that a new password-authenticated session
 * completed MFA.
 *
 * Registered as a GLOBAL APP_GUARD (like MustChangePasswordGuard), so it runs
 * BEFORE the controller-scoped SupabaseGuard/RolesGuard and `request.user` is
 * usually still undefined. FR-014: it reads the request's immutable
 * authorization snapshot, built lazily from the verified bearer or BFF
 * principal by whichever guard needs it first.
 *
 * Routes marked @AllowWithoutMfa() and @Public() always pass — that allowlist
 * is the only reason a non-compliant user can still reach the enrolment
 * endpoints and is not locked out of becoming compliant.
 */
@Injectable()
export class MfaPolicyGuard implements CanActivate {
  private readonly logger = new Logger(MfaPolicyGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const proofMode = this.reflector.getAllAndOverride<MfaProofMode>(
      MFA_PROOF_MODE_KEY,
      [context.getHandler(), context.getClass()],
    );
    const exempt = this.reflector.getAllAndOverride<boolean>(
      ALLOW_WITHOUT_MFA_KEY,
      [context.getHandler(), context.getClass()],
    );
    // A conditional proof marker wins over a broad exemption if both are ever
    // applied accidentally. Sensitive factor mutations must not become exempt.
    if (exempt && !proofMode) return true;

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<
      Request & { params?: { userId?: string } }
    >();

    // FR-014: every input below (tenant, require_mfa, the actor's verified
    // factor and the current session's proof) comes from the request's ONE
    // immutable snapshot. A bearer that cannot be verified is refused inside
    // the resolver: skipping MFA for it would fail open if another guard then
    // authenticates.
    let snapshot: RequestAuthorizationSnapshot | null;
    try {
      snapshot = await requestAuthorizationSnapshot(this.prisma, request);
    } catch (error) {
      if (!(error instanceof SnapshotUnavailableError)) throw error;
      // Fail CLOSED. A settings/factor lookup can fail while an unrelated API
      // dependency still works; allowing the request turns that partial outage
      // into a concrete mandatory-MFA bypass for password-only bearer tokens.
      this.logger.error(`MFA policy check could not be evaluated: ${error.reason}`);
      throw new ServiceUnavailableException({
        statusCode: 503,
        error: 'Service Unavailable',
        code: 'MFA_POLICY_UNAVAILABLE',
        message: 'Unable to verify MFA policy. Please try again.',
      });
    }
    // No bearer at all → SupabaseGuard fails closed on unauthenticated access.
    // Answering 403 MFA_REQUIRED here would leak that the tenant enforces MFA.
    if (!snapshot) return true;
    const userId = snapshot.subjectId;
    const verdict = decideMfaPolicy(snapshot, proofMode, request.params?.userId);
    if (verdict === 'allow') return true;

    this.logger.warn(
      `Blocked API access for user ${userId}: this session has no current ` +
        `second-factor proof${proofMode ? ' for an MFA mutation' : ''}`,
    );
    throw new ForbiddenException({
      statusCode: 403,
      error: 'Forbidden',
      code: 'MFA_REQUIRED',
      message: proofMode
        ? 'Complete two-factor verification before changing MFA settings.'
        : 'Your school requires two-factor authentication. Complete ' +
          'verification in Security settings to continue.',
    });
  }
}
