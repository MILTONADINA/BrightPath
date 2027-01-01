import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { loadSessionAssurance } from '../auth/mfa-session-proof.helper';
import { MFA_REQUIRED_MESSAGE } from '../auth/mfa-policy.guard';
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
      // The code the portal client sends to the second-factor ceremony.
      throw Object.assign(
        new ForbiddenException({
          statusCode: 403,
          error: 'Forbidden',
          code: 'MFA_REQUIRED',
          message: MFA_REQUIRED_MESSAGE,
        }),
        { provenNoEffect: true },
      );
    return true;
  }
}
