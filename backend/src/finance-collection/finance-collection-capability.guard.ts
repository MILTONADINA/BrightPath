import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { FinanceCollectionCapabilityId } from '../common/capabilities/finance-collection.capabilities';
import { requestGrantPrincipalId } from '../common/request-identity';
import { requireTenantId } from '../common/require-tenant-id';
import { FinanceCollectionCapabilityService } from './finance-collection-capability.service';
import { financeForbidden } from '../finance/finance-refusal';
import { secondFactorProven } from '../auth/role-grants/session-second-factor';
import { ErrorCode } from '../common/errors/error-codes';
import { StepUpRefusal } from '../common/errors/step-up-refusal.exception';

const FEE_WRITE = Symbol('feeMoneyWrite');
export const FeeMoneyWrite = () => SetMetadata(FEE_WRITE, true);

export function requireFeeFactor(req: RoleScopedRequest) {
  if (!secondFactorProven(req)) {
    throw new StepUpRefusal(
      ErrorCode.SECURITY_STEP_UP_REQUIRED,
      'Confirm your identity before changing school fees',
      { purpose: 'SCHOOL_DUTY' },
    );
  }
}

export const FINANCE_COLLECTION_CAPABILITY_KEY = 'financeCollectionCapability';

/** The duty a declared capability is checked under (LB-06-F04). */
export interface FinanceCollectionCapabilityNeed {
  capability: FinanceCollectionCapabilityId;
  duty: 'RECORD' | 'APPROVE';
}

/**
 * A read either of several capabilities admits (a fee-policy draft read by its
 * preparer or by the distinct approver who must publish it, O-19-1). The
 * request scope is the union of the schools where any of them is held.
 */
export interface FinanceCollectionCapabilityAnyOf {
  anyOf: readonly FinanceCollectionCapabilityId[];
}

export const RequiresAnyFinanceCollectionCapability = (
  ...ids: FinanceCollectionCapabilityId[]
) =>
  SetMetadata(FINANCE_COLLECTION_CAPABILITY_KEY, {
    anyOf: Object.freeze([...ids]),
  } satisfies FinanceCollectionCapabilityAnyOf);

/** Only reads admit a publisher without an issuing grant. */
export const BatchReview = () =>
  RequiresAnyFinanceCollectionCapability(
    'finance.invoice.issue',
    'finance.fee.publish',
  );

/** Declares the one capability a finance-collection handler needs. */
export const RequiresFinanceCollectionCapability = (
  id: FinanceCollectionCapabilityId,
) => SetMetadata(FINANCE_COLLECTION_CAPABILITY_KEY, id);

/**
 * Declares that a handler needs the APPROVE duty of a capability whose closed
 * id also admits the request (a reversal decision): recording authority alone
 * is refused, so the approver is not the preparer (LB-06-F04).
 */
export const RequiresFinanceCollectionApproval = (
  id: FinanceCollectionCapabilityId,
) =>
  SetMetadata(FINANCE_COLLECTION_CAPABILITY_KEY, {
    capability: id,
    duty: 'APPROVE',
  } satisfies FinanceCollectionCapabilityNeed);

/**
 * Authority is the declared capability held in a school of the caller's tenant;
 * no role label is read. The request scope becomes exactly the schools where
 * the capability is held, so a grant in one school never reaches a sibling.
 * A handler that declares no capability is refused. The refusal and its log
 * line carry no identifier (FR-001, `finance.access.denied`).
 *
 * Why derivation suffices here (row 91a): a school the request names is never
 * read as authority. Every handler that accepts one (due-policy record and
 * current, fee-item create, supersede and list, ledger reconciliation) refuses
 * or narrows it against this scope before any database access, proven per
 * handler in finance-collection-named-school.row-91a.spec.ts.
 */
@Injectable()
export class FinanceCollectionCapabilityGuard implements CanActivate {
  private readonly logger = new Logger('finance.access.denied');

  constructor(
    private readonly reflector: Reflector,
    private readonly capability: FinanceCollectionCapabilityService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const handler = context.getHandler();
    if (!handler || typeof this.reflector?.getAllAndOverride !== 'function') {
      throw financeForbidden('Finance operation metadata is unavailable.');
    }
    const declared = this.reflector.getAllAndOverride<
      | FinanceCollectionCapabilityId
      | FinanceCollectionCapabilityNeed
      | FinanceCollectionCapabilityAnyOf
      | undefined
    >(FINANCE_COLLECTION_CAPABILITY_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const anyOf =
      typeof declared === 'object' && 'anyOf' in declared
        ? declared.anyOf
        : null;
    const need =
      typeof declared === 'object' && !('anyOf' in declared) ? declared : null;
    const needed = typeof declared === 'string' ? declared : need?.capability;
    const approval = need?.duty === 'APPROVE';
    const req = context.switchToHttp().getRequest<RoleScopedRequest>();
    const tenantId = requireTenantId(req.user?.tenant_id);
    // Grants are never read for an impersonated subject (FR-016): 403.
    const actorId = requestGrantPrincipalId(req);
    const reader = approval ? this.capability?.organizationsWithApproval : this.capability?.organizationsWith;
    if (typeof reader !== 'function') {
      throw financeForbidden('The finance grant reader is unavailable.');
    }
    const schools = anyOf
      ? await this.schoolsWithAny(tenantId, actorId, anyOf)
      : needed
        ? await (approval
            ? this.capability.organizationsWithApproval(
                tenantId,
                actorId,
                needed,
              )
            : this.capability.organizationsWith(tenantId, actorId, needed))
        : [];
    if (schools.length === 0) {
      this.logger.warn(
        `denied capability=${anyOf ? anyOf.join('|') : (needed ?? 'undeclared')}`,
      );
      throw financeForbidden(
        'The finance capability for this operation is required.',
      );
    }
    if (Reflect.getMetadata(FEE_WRITE, handler) === true) {
      requireFeeFactor(req);
    }
    req.organizationScope = { tenantWide: false, organizationIds: schools };
    return true;
  }

  /** Union of the schools where any listed capability is held; none listed admits nothing. */
  private async schoolsWithAny(
    tenantId: string,
    actorId: string,
    ids: readonly FinanceCollectionCapabilityId[],
  ): Promise<string[]> {
    const found = new Set<string>();
    for (const id of ids)
      for (const org of await this.capability.organizationsWith(
        tenantId,
        actorId,
        id,
      ))
        found.add(org);
    return [...found];
  }
}
