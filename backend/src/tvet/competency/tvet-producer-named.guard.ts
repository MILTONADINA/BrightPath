/**
 * J160 and J162 (feature 91 J160-J162-SCREENS): who the rule and invalidation
 * routes admit beyond the role door. A staff member the role gate would refuse
 * enters only when the school has named them for the route's approver family.
 * Role labels are neither read nor created here.
 */
import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import {
  AdmitsStaffByGrant,
  reachRows,
  type StaffGrantRequest,
} from '../../auth/role-grants/staff-grant-route';
import { namedSchool } from '../../auth/role-grants/staff-route-schools';
import { ErrorCode } from '../../common/errors/error-codes';
import { isImpersonatedRequest } from '../../common/request-identity';
import { TVET_PRODUCER_APPROVERS } from './tvet-governed-producers.service';
import type { NamedProducerApprovers } from './tvet-producer-governance.helper';

/** The same two rows of PRODUCER_APPROVER_FAMILY, typed so the census reads them. */
const APPROVER_OF = {
  competency_rule_versions: 'tvet.competency_rules',
  competency_outcome_invalidations: 'tvet.evidence_invalidation',
} as const;

export const TVET_PRODUCER_NOMINATION = 'tvetProducerNomination';

export type NominatedProducerFamily =
  'competency_rule_versions' | 'competency_outcome_invalidations';

export interface ProducerNomination {
  family: NominatedProducerFamily;
  /** True where the role door alone admits nobody (the choice lists). */
  always: boolean;
}

const logger = new Logger('TvetProducerNamedGuard');

export function refuseProducer(): ForbiddenException {
  logger.warn('competency producer operation denied');
  return new ForbiddenException({ code: ErrorCode.OPERATION_NOT_PERMITTED });
}

/** A request naming two schools could be checked at one and served the other. */
function namesTwoSchools(request: StaffGrantRequest): boolean {
  const body = (request.body as { organization_id?: unknown } | undefined)
    ?.organization_id;
  const query = request.query?.organization_id;
  return body !== undefined && query !== undefined && body !== query;
}

/** Opens the staff door on a handler and records the family its check asks. */
export const AdmitsNamedProducer = (
  family: NominatedProducerFamily,
  { always = false } = {},
) =>
  applyDecorators(
    SetMetadata(TVET_PRODUCER_NOMINATION, {
      family,
      always,
    } satisfies ProducerNomination),
    AdmitsStaffByGrant(namedSchool, refuseProducer),
  );

@Injectable()
export class TvetProducerNamedGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(TVET_PRODUCER_APPROVERS)
    private readonly approvers: NamedProducerApprovers,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Annotated, not inferred: the family census compiles without packages.
    const route: ProducerNomination | undefined = this.reflector.get(
      TVET_PRODUCER_NOMINATION,
      context.getHandler(),
    );
    if (!route) return true;
    const request = context
      .switchToHttp()
      .getRequest<StaffGrantRequest & AuthenticatedRequest>();
    const userId = request.user?.sub;
    if (!userId) throw new UnauthorizedException();
    // `sub` is the impersonated person; their nomination is never read.
    if (isImpersonatedRequest(request)) throw refuseProducer();
    if (namesTwoSchools(request)) throw refuseProducer();
    const staffDoor = request.staffGrantSchool;
    // The role door already decided; its holders keep what they had.
    if (!staffDoor && !route.always) return true;
    const school = await namedSchool({ request } as Parameters<
      typeof namedSchool
    >[0]);
    if (!school || (staffDoor && staffDoor !== school)) throw refuseProducer();
    const named = await this.approvers.isNamedApprover(
      school,
      APPROVER_OF[route.family],
      userId,
    );
    if (!named) throw refuseProducer();
    // The school scope the service reads: exactly the one decided here. The
    // row is no role, so no role test matches it.
    if (staffDoor) request.authorizedRoleRows = reachRows(request);
    return true;
  }
}
