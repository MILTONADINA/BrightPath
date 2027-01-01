import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  NotFoundException,
  SetMetadata,
  type Type,
  UseGuards,
} from '@nestjs/common';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { Reflector } from '@nestjs/core';
import { isUUID } from 'class-validator';
import {
  domainError,
  resolveStaffActor,
} from '../alumni/alumni-onboarding-events-contribution.helper';
import {
  principalLivenessFailure,
  requestAuthorizationSnapshot,
} from '../auth/request-authorization-snapshot.helper';
import { schoolsHolding } from '../auth/role-grants/school-capability-schools.helper';
import { assertNoSuppliedTenantMismatch } from '../auth/role-grants/school-capability-scope.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { AlumniOecGrantResolver } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import { isImpersonatedRequest } from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';

// Run the canonical DTO checks before the idempotency interceptor reserves a
// key. Never infer no-effect from an exception after the handler has run.
// A class, not an object, so a census that stands in for route guards sees it.
export function ValidateFundWrite(metatype: Type<object>) {
  const pipe = new BrightPathValidationPipe();
  class FundWriteBodyGuard implements CanActivate {
    async canActivate(context: ExecutionContext) {
      const req = context
        .switchToHttp()
        .getRequest<{ body: unknown; params?: { id?: string } }>();
      await pipe.transform(req.body, { type: 'body', metatype });
      if (req.params?.id !== undefined && !isUUID(req.params.id))
        throw new NotFoundException('Resource not found');
      return true;
    }
  }
  return UseGuards(FundWriteBodyGuard);
}

type FundGrant = 'finance.fund.allocate' | 'finance.fund.correct';
const FUND_GRANTS = Symbol('fund-grants');
export const RequiresFundGrant = (...ids: FundGrant[]) =>
  SetMetadata(FUND_GRANTS, ids);

/** Keep fund capabilities out of unrelated alumni requests. */
export function resolveFundActor(
  req: RoleScopedRequest,
  school: string,
  grants: AlumniOecGrantResolver,
) {
  return resolveStaffActor(req, school, grants);
}

/** AO-7: no label fallback, including on a replay before the handler runs. */
@Injectable()
export class RestrictedFundStepUpGuard implements CanActivate {
  private readonly logger = new Logger(RestrictedFundStepUpGuard.name);
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const ids = this.reflector.get<FundGrant[]>(
      FUND_GRANTS,
      context.getHandler(),
    );
    const req = context.switchToHttp().getRequest<
      RoleScopedRequest & {
        method: string;
        body?: { organization_id?: unknown };
        query?: { organization_id?: unknown };
      }
    >();
    const { sub, tenant_id: tenant } = req.user ?? {};
    const denied = () => domainError(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    if (!ids?.length || !sub || !tenant || isImpersonatedRequest(req))
      throw denied();
    const snapshot = await requestAuthorizationSnapshot(this.prisma, req);
    if (
      !snapshot ||
      snapshot.subjectId !== sub ||
      snapshot.principalTenantId !== tenant ||
      principalLivenessFailure(snapshot)
    )
      throw denied();
    assertNoSuppliedTenantMismatch(req, tenant, sub, this.logger);
    const school =
      req.method === 'GET'
        ? req.query?.organization_id
        : req.body?.organization_id;
    if (typeof school !== 'string' || !isUUID(school)) throw denied();
    const schools = (
      await Promise.all(
        ids.map((id) =>
          schoolsHolding(
            tenant,
            sub,
            id,
            new Date(),
            this.prisma,
            snapshot.mfa.sessionProven === true,
          ),
        ),
      )
    ).flat();
    if (!schools.length) throw denied();
    if (!schools.includes(school))
      throw new NotFoundException('School not found');
    req.tenantId = tenant;
    req.organizationScope = { tenantWide: false, organizationIds: [school] };
    return true;
  }
}
