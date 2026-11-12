import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode } from '../common/errors/error-codes';
import { checkSingleDomain } from '../common/graph-locale-policy-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import { writeLocalePolicyAudit } from './locale-policy-audit.helper';
import type { LocalePolicyRequest } from './locale-policy-request';

export const SAFEGUARDING_DOMAINS_KEY = 'safeguardingDomains';

/**
 * Declares the safeguarding domain(s) a handler reads (FR-016). A specialist
 * feature declares exactly one; declaring two or more is the cross-domain
 * combination this control forbids.
 */
export const SafeguardingDomains = (...domains: string[]) =>
  SetMetadata(SAFEGUARDING_DOMAINS_KEY, domains);

/**
 * BP-SAFEGUARDING-DOMAIN-BOUNDARY-001 (US-24.5, FR-016). Control prerequisite:
 * a handler that declares anything other than exactly one known safeguarding
 * domain is refused, and the denial is audited as
 * `safeguarding.cross_domain.denied` with no protected identifier. There is no
 * combined-risk endpoint, label, truancy inference or automatic external report
 * anywhere in this feature; each domain carries its own capability.
 */
@Injectable()
export class LocalePolicySafeguardingBoundaryGuard implements CanActivate {
  private readonly logger = new Logger('SafeguardingBoundary');

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const domains =
      this.reflector.getAllAndOverride<string[] | undefined>(
        SAFEGUARDING_DOMAINS_KEY,
        [context.getHandler(), context.getClass()],
      ) ?? [];
    const verdict = checkSingleDomain(domains);
    if (verdict.ok) return true;
    const req = context.switchToHttp().getRequest<LocalePolicyRequest>();
    const tenantId = req.user?.tenant_id;
    this.logger.warn('safeguarding_cross_domain_denied');
    if (tenantId) {
      await this.prisma.$transaction((tx) =>
        writeLocalePolicyAudit(tx, {
          tenantId,
          organizationId: null,
          actorId: null,
          event: 'safeguarding.cross_domain.denied',
          resourceType: 'safeguarding_domain_boundary',
          resourceId: null,
          changes: { domain_count: domains.length },
        }),
      );
    }
    throw new ForbiddenException({
      code: ErrorCode.LOCALE_SAFEGUARDING_CROSS_DOMAIN,
      message: 'Safeguarding domains cannot be combined.',
    });
  }
}

/**
 * Derived outputs that FR-016 forbids anywhere in the platform. Used by the
 * static check in the US-24.5 spec; listed here so the vocabulary is one place.
 */
export const FORBIDDEN_SAFEGUARDING_DERIVATIONS = [
  'dangerousness',
  'risk_label',
  'combined_risk',
  'truancy_inference',
  'auto_police_report',
  'automatic_police_report',
] as const;
