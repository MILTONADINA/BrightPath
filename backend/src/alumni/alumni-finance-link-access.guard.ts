import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { Prisma } from '@prisma/client';
import {
  principalLivenessFailure,
  requestAuthorizationSnapshot,
} from '../auth/request-authorization-snapshot.helper';
import { loadSessionAssurance } from '../auth/mfa-session-proof.helper';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import { assertNoSuppliedTenantMismatch } from '../auth/role-grants/school-capability-scope.helper';
import { schoolsHolding } from '../auth/role-grants/school-capability-schools.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ErrorCode } from '../common/errors/error-codes';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { LinkFinanceContributionDto } from './dto/alumni-contribution-model.dto';
import { isImpersonatedRequest } from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';

export const LINK_FINANCE_GRANT = 'alumni.contribution.link-finance';

type LinkRequest = RoleScopedRequest & {
  method: string;
  body?: { alumni_id?: unknown; relationship_version_id?: unknown };
  query?: { organization_id?: unknown };
};

const denied = () =>
  new ForbiddenException({
    code: ErrorCode.ALUMNI_CONTRIBUTION_CAPABILITY_DENIED,
  });

/**
 * J175: linking a payment is decided by the stored grant at the
 * contribution's own school, whatever role admitted the request. It runs
 * before the idempotency interceptor, so a stored answer passes the same read.
 */
@Injectable()
export class ContributionLinkGrantGuard implements CanActivate {
  private readonly logger = new Logger(ContributionLinkGrantGuard.name);

  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<LinkRequest>();
    const { sub, tenant_id: tenant } = req.user ?? {};
    if (!sub || !tenant || isImpersonatedRequest(req)) throw denied();
    const snapshot = await requestAuthorizationSnapshot(this.prisma, req);
    if (
      !snapshot ||
      snapshot.subjectId !== sub ||
      snapshot.principalTenantId !== tenant ||
      principalLivenessFailure(snapshot)
    )
      throw denied();
    assertNoSuppliedTenantMismatch(req, tenant, sub, this.logger);
    const schools = await schoolsHolding(
      tenant,
      sub,
      LINK_FINANCE_GRANT,
      new Date(),
      this.prisma,
      snapshot.mfa.sessionProven === true,
    );
    if (!schools.length) throw denied();
    // A malformed link is refused here, before a request key is reserved.
    if (req.method !== 'GET')
      await new BrightPathValidationPipe().transform(req.body, {
        type: 'body',
        metatype: LinkFinanceContributionDto,
      });
    const school = await this.requestSchool(req, tenant, sub);
    if (!school || !schools.includes(school))
      throw new NotFoundException('School not found');
    req.tenantId = tenant;
    req.organizationScope = { tenantWide: false, organizationIds: [school] };
    return true;
  }

  /** The list names its school; a link takes the alumnus's own school. */
  private async requestSchool(
    req: LinkRequest,
    tenant: string,
    actor: string,
  ): Promise<string | null> {
    if (req.method === 'GET') {
      const named = req.query?.organization_id;
      return typeof named === 'string' && isUUID(named) ? named : null;
    }
    const { alumni_id: alumnus, relationship_version_id: binding } =
      req.body ?? {};
    if (typeof alumnus !== 'string' || !isUUID(alumnus)) return null;
    // Nobody links the money of their own alumni record.
    if (typeof binding === 'string' && isUUID(binding)) {
      const own = await this.prisma.alumni_identity_bindings.findFirst({
        where: { tenant_id: tenant, id: binding, principal_id: actor },
        select: { id: true },
      });
      if (own) throw denied();
    }
    const row = await this.prisma.alumni.findFirst({
      where: { tenant_id: tenant, id: alumnus },
      select: { students: { select: { organization_id: true } } },
    });
    return row?.students.organization_id ?? null;
  }
}

/** The grant and this session's second factor, read again after the lock. */
export function linkRecheck(
  tenantId: string,
  actorId: string,
  sessionId: string | null,
) {
  return async (tx: Prisma.TransactionClient, school: string) => {
    const { elevation } = await loadSessionAssurance(tx, actorId, sessionId);
    const held = await holdsCapability(
      tenantId,
      school,
      LINK_FINANCE_GRANT,
      actorId,
      new Date(),
      tx,
      elevation !== null,
    );
    if (!held) throw denied();
  };
}
