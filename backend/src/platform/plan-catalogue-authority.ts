import {
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { loadSessionElevation } from '../auth/mfa-session-proof.helper';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { StepUpRefusal } from '../common/errors/step-up-refusal.exception';
import { requestGrantPrincipalId } from '../common/request-identity';

export type PlanDutyCapability = 'saas.catalog.manage' | 'saas.catalog.approve';

const refused = (capability: PlanDutyCapability) =>
  new DomainException(
    ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED,
    'This price list operation is not granted',
    { capability },
  );

/**
 * PROVISIONAL (CTO defaults of 2026-12-31, item 3): the plan-feature, feature
 * list and operation-map routes admit as the commercial offer does, by the
 * signed operator roster naming the capability and a live platform-operator
 * grant. No product route stores saas.catalog.* on a grant, so a
 * stored-operation check admits nobody. The second-operator rule is held by the
 * services and the database functions.
 */
@Injectable()
export class PlanCatalogueAuthority {
  constructor(private readonly sources: AuthoritySourceResolver) {}

  async assert(
    actorId: string,
    capability: PlanDutyCapability,
    records = false,
  ): Promise<void> {
    if (await this.sources.holdsForCaller(actorId, capability, { records })) {
      return;
    }
    throw refused(capability);
  }

  /**
   * The lists a draft is picked from answer as the draft itself would, so New
   * draft works before the first rostered write recorded the roster.
   */
  async assertMayDraft(actorId: string): Promise<void> {
    const capability = 'saas.catalog.manage';
    if (
      await this.sources.holdsAsOperator(actorId, capability, undefined, true)
    ) {
      return;
    }
    throw refused(capability);
  }

  /**
   * Asked inside the writing transaction, after its lock: the roster, the live
   * grant and the session's second factor as they are now, not as the request
   * found them.
   */
  async assertStill(
    tx: Prisma.TransactionClient,
    actorId: string,
    capability: PlanDutyCapability,
    sessionId: string | null | undefined,
  ): Promise<void> {
    if (!(await this.sources.holdsAsOperator(actorId, capability, tx))) {
      throw refused(capability);
    }
    if (!(await loadSessionElevation(tx, actorId, sessionId ?? null))) {
      throw new StepUpRefusal(
        ErrorCode.SECURITY_STEP_UP_REQUIRED,
        'Confirm your identity again to do this.',
      );
    }
  }
}

const PLAN_DUTY_KEY = 'plan-catalogue:duty';

export const PlanDuty = (capability: PlanDutyCapability) =>
  SetMetadata(PLAN_DUTY_KEY, capability);

/**
 * A guard runs before the idempotency replay, so a stored answer passes the
 * same live roster-and-grant read as the first one.
 */
@Injectable()
export class PlanDutyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authority: PlanCatalogueAuthority,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const capability = this.reflector.get<PlanDutyCapability | undefined>(
      PLAN_DUTY_KEY,
      context.getHandler(),
    );
    if (!capability) return true;
    const req = context
      .switchToHttp()
      .getRequest<Parameters<typeof requestGrantPrincipalId>[0]>();
    await this.authority.assert(requestGrantPrincipalId(req), capability, true);
    return true;
  }
}
