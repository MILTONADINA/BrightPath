/**
 * The step-up of a publication, as a guard: guards run before the idempotency
 * interceptor, so a stored answer is not replayed to a session whose second
 * factor has run out. The writer reads the factor again under its lock.
 */
import { CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { requireFreshFactor } from './security-step-up.helper';

@Injectable()
export class SecurityStepUpGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    await requireFreshFactor(
      this.prisma,
      request.user?.sub ?? '',
      (request.user as { sessionId?: string } | undefined)?.sessionId,
    );
    return true;
  }
}
