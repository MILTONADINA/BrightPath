import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { loadSessionAssurance } from '../auth/mfa-session-proof.helper';
import { reauthRequiredException } from '../auth/security-principal-threat.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * A decision on a request needs a proven second factor. A guard runs before
 * the idempotency interceptor, so a refusal leaves the intent unused.
 */
@Injectable()
export class TvetProducerStepUpGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext) {
    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const proof = await loadSessionAssurance(
      this.prisma,
      user.sub,
      user.sessionId ?? null,
    );
    if (proof.elevation === null)
      throw Object.assign(reauthRequiredException(), { provenNoEffect: true });
    return true;
  }
}
