/**
 * J085 and J161: the feature 92 FR-018 and feature 91 FR-022 routes admit by
 * stored grant at the school the request names, never by role label. Drafting
 * needs the drafter capability; review needs a school-named approver; the list
 * takes either, and the service narrows what a non-approver reads.
 */
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { isUUID } from 'class-validator';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { holdsCapability } from '../../auth/role-grants/school-capability-holding.helper';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { isImpersonatedRequest } from '../../common/request-identity';
import { requireTenantId } from '../../common/require-tenant-id';
import { PrismaService } from '../../prisma/prisma.service';
import { TVET_PRODUCER_APPROVERS } from './tvet-governed-producers.service';
import type { NamedProducerApprovers } from './tvet-producer-governance.helper';

const DRAFT_CAPABILITY = {
  competency_assessor_qualifications:
    'tvet.assessor_qualification_request.create',
  placement_records: 'tvet.placement_record_request.create',
} as const;

/** Each producer family here is also the name of its approver family. */
type GovernedFamily =
  'competency_assessor_qualifications' | 'placement_records';

interface GovernedRoute {
  family: GovernedFamily;
  act: 'draft' | 'review' | 'list';
}

const GOVERNED_ROUTE = 'tvetGovernedRecordsRoute';

export const GovernedRecords = (
  family: GovernedFamily,
  act: GovernedRoute['act'],
) => SetMetadata(GOVERNED_ROUTE, { family, act } satisfies GovernedRoute);

type GovernedRequest = AuthenticatedRequest & {
  body?: { organization_id?: unknown };
  query?: { organization_id?: unknown };
  authorizedRoleRows?: { role: string; organization_id: string }[];
  authorizedRoles?: string[];
};

@Injectable()
export class TvetGovernedRecordsGuard implements CanActivate {
  private readonly logger = new Logger(TvetGovernedRecordsGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    @Inject(TVET_PRODUCER_APPROVERS)
    private readonly approvers: NamedProducerApprovers,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const route: GovernedRoute | undefined = this.reflector.get(
      GOVERNED_ROUTE,
      context.getHandler(),
    );
    const request = context.switchToHttp().getRequest<GovernedRequest>();
    const userId = request.user?.sub;
    if (!userId) throw new UnauthorizedException();
    // `sub` is the impersonated person; their grants are never read.
    if (!route || isImpersonatedRequest(request)) this.refuse();
    const tenantId = requireTenantId(request.user?.tenant_id);
    const named =
      route.act === 'list'
        ? request.query?.organization_id
        : request.body?.organization_id;
    if (typeof named !== 'string' || !isUUID(named))
      throw new NotFoundException('Not found');

    const drafts =
      route.act !== 'review' &&
      (await this.holds(tenantId, named, route.family, userId));
    const admitted =
      drafts ||
      (route.act !== 'draft' &&
        (await this.approvers.isNamedApprover(named, route.family, userId)));
    if (!admitted) this.refuse();

    // The school scope the service reads: exactly the one decided here.
    request.authorizedRoleRows = [
      { role: 'school_capability_holder', organization_id: named },
    ];
    request.authorizedRoles = [];
    return true;
  }

  private async holds(
    tenantId: string,
    organizationId: string,
    family: GovernedFamily,
    userId: string,
  ): Promise<boolean> {
    try {
      return await holdsCapability(
        tenantId,
        organizationId,
        DRAFT_CAPABILITY[family],
        userId,
        new Date(),
        this.prisma,
      );
    } catch (error) {
      // No factor is passed here, so a grant that needs one is not held.
      if (
        error instanceof DomainException &&
        error.code === ErrorCode.SECURITY_STEP_UP_REQUIRED
      )
        return false;
      throw error;
    }
  }

  private refuse(): never {
    this.logger.warn('governed records operation denied');
    throw new ForbiddenException({ code: ErrorCode.OPERATION_NOT_PERMITTED });
  }
}
