import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../auth/public.decorator';
import { resolveAuthenticatedTenantId } from '../common/guards/subscription-tenant-resolver';
import { PrismaService } from '../prisma/prisma.service';
import { requireStandingWrite } from './school-standing-admission.helper';
import { admitByStanding } from './school-standing.decorator';
import { SCHOOL_STANDING, SchoolStanding } from './school-standing.service';

/** INV-AUTHZ-555: global, ahead of SubscriptionGuard. A tenant without a trial
 * record, or a runtime that does not admit practice sign-up, is untouched. */
@Injectable()
export class SchoolReadOnlyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    @Inject(SCHOOL_STANDING) private readonly standing: SchoolStanding,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets))
      return true;
    if (!this.standing.active()) return true;
    const request = context.switchToHttp().getRequest<{
      tenantId?: string;
      user?: { tenant_id?: string | null };
      headers?: unknown;
    }>();
    // Authenticated principal only, exactly as SubscriptionGuard resolves it.
    const tenantId =
      request.tenantId ??
      request.user?.tenant_id ??
      (await resolveAuthenticatedTenantId(this.prisma, request));
    if (!tenantId) return true;
    const access = await this.standing.snapshot(request, tenantId);
    if (!access) return true;
    requireStandingWrite(
      this.reflector,
      context,
      access,
      this.standing.clock.now(),
    );
    if (access.mayRead) admitByStanding(request);
    return true;
  }
}
