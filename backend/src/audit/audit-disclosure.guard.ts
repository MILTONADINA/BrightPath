import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import {
  SECURITY_AUDIT_CAPABILITIES,
  SECURITY_AUDIT_CAPABILITY_SOURCE,
  type SecurityAuditCapabilitySource,
} from '../common/capabilities/security-audit.capabilities';
import {
  auditDisclosureDenied,
  auditPrincipalFromRequest,
  authorizeAuditDisclosure,
  type AuditRequestLike,
} from './audit-disclosure.helper';
import {
  recordPlatformReadDenial,
  writePlatformReadReceipt,
} from './audit-read-scope.helper';

export const AUDIT_DISCLOSURE_ROUTE_KEY = 'audit_disclosure_route';

export interface AuditDisclosureRouteOptions {
  /** Stable route label recorded on the receipt (never a payload). */
  route: string;
  /**
   * 'tenant': the session tenant's facts (settings, security reads).
   * 'platform': cross-tenant platform audit reads, which need the distinct
   * platform audit capability (deny-by-default) and are never routine.
   */
  scope: 'tenant' | 'platform';
}

/** Marks an existing audit-read route as a governed disclosure path (FR-013). */
export const AuditDisclosureRoute = (options: AuditDisclosureRouteOptions) =>
  SetMetadata(AUDIT_DISCLOSURE_ROUTE_KEY, options);

/**
 * FR-009 / FR-010 / FR-013 guard for existing audit-read paths. Runs after
 * SupabaseGuard and RolesGuard. A support principal (platform operator or an
 * impersonation session) without an active exceptional grant is denied with
 * the identity-opaque error; an allowed tenant or platform read writes its
 * disclosure receipt before the handler reads any fact (FR-010).
 */
@Injectable()
export class AuditDisclosureGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    @Inject(SECURITY_AUDIT_CAPABILITY_SOURCE)
    private readonly capabilities: SecurityAuditCapabilitySource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const options =
      this.reflector.getAllAndOverride<AuditDisclosureRouteOptions>(
        AUDIT_DISCLOSURE_ROUTE_KEY,
        [context.getHandler(), context.getClass()],
      );
    if (!options) throw auditDisclosureDenied();
    const req = context.switchToHttp().getRequest<AuditRequestLike>();
    const principal = auditPrincipalFromRequest(req);
    if (options.scope === 'platform') {
      const held =
        !principal.impersonating &&
        !!principal.userId &&
        (this.capabilities.platformRead
          ? await this.capabilities.platformRead(
              principal.userId,
              req.user?.sessionId ?? null,
            )
          : this.capabilities.holds(
              principal.roles,
              SECURITY_AUDIT_CAPABILITIES.PLATFORM_READ,
            ));
      if (!held) {
        await recordPlatformReadDenial(this.prisma, {
          req,
          actorId: principal.userId,
          route: options.route,
        });
        throw auditDisclosureDenied();
      }
      // FR-010: the platform read's receipt is written before the handler reads.
      await writePlatformReadReceipt(this.prisma, {
        req,
        actorId: principal.userId,
        route: options.route,
      });
      return true;
    }
    await authorizeAuditDisclosure(this.prisma, this.capabilities, {
      req,
      operation: 'READ',
      capability: null,
      targetTenantId: principal.tenantId,
      route: options.route,
    });
    return true;
  }
}
