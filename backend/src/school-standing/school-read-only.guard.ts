import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ALLOW_PASSWORD_CHANGE_KEY } from '../auth/allow-password-change.decorator';
import { ALLOW_WITHOUT_MFA_KEY } from '../auth/allow-without-mfa.decorator';
import { IS_PUBLIC_KEY } from '../auth/public.decorator';
import { resolveAuthenticatedTenantId } from '../common/guards/subscription-tenant-resolver';
import { PrismaService } from '../prisma/prisma.service';
import { requireTrialWrite } from '../tenancy-lifecycle/trial-lifecycle-state.helper';
import {
  ALLOW_WHILE_READ_ONLY_KEY,
  SCHOOL_DATA_EXPORT_KEY,
  admitByStanding,
  admitReadOnlyExport,
} from './school-standing.decorator';
import { SCHOOL_STANDING, SchoolStanding } from './school-standing.service';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
/** Own session, factor and password ceremonies are not writes of the school. */
const EXEMPT_KEYS = [
  ALLOW_WHILE_READ_ONLY_KEY,
  SCHOOL_DATA_EXPORT_KEY,
  ALLOW_WITHOUT_MFA_KEY,
  ALLOW_PASSWORD_CHANGE_KEY,
];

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
      method: string;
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
    const exempt = EXEMPT_KEYS.some((key) =>
      this.reflector.getAllAndOverride<boolean>(key, targets),
    );
    const at = this.standing.clock.now();
    if (!SAFE_METHODS.has(request.method) && !exempt)
      requireTrialWrite(access, at);
    if (!access.mayRead) return true;
    admitByStanding(request);
    const readOnly = !access.mayWrite || at.getTime() >= access.validUntilMs;
    if (
      readOnly &&
      this.reflector.get<boolean>(SCHOOL_DATA_EXPORT_KEY, context.getHandler())
    )
      admitReadOnlyExport(request);
    return true;
  }
}
