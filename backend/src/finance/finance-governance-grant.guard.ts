/**
 * Feature 19 FR-035-AC-6: who reaches the governance routes. Admission is the
 * stored named school grant read by the feature 30 FR-072 reader; no role
 * label is read. The request school scope becomes the schools where the caller
 * holds a capability of the route's duty; the service then requires the exact
 * family and duty under the school lock.
 */
import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import { schoolsHolding } from '../auth/role-grants/school-capability-schools.helper';
import { assertNoSuppliedTenantMismatch } from '../auth/role-grants/school-capability-scope.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';
import { FINANCE_GOVERNANCE_FAMILIES } from './finance-governance-contract.helper';
import { financeForbidden } from './finance-refusal';

type Duty = 'draft' | 'publish';
const DUTIES_KEY = 'financeGovernanceDuties';

/** The duties whose capability admits a handler; none declared admits nobody. */
export const FinanceGovernanceDuties = (...duties: Duty[]) =>
  SetMetadata(DUTIES_KEY, duties);

/** Only the current session's provider-owned elevation counts as verified. */
export function mfaProven(req: RoleScopedRequest, userId: string): boolean {
  try {
    const snapshot = requireRequestSnapshot(req);
    return snapshot.subjectId === userId && snapshot.mfa.sessionProven === true;
  } catch {
    return false;
  }
}

@Injectable()
export class FinanceGovernanceGrantGuard implements CanActivate {
  private readonly logger = new Logger('finance.governance.denied');

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const duties =
      this.reflector.get<Duty[] | undefined>(
        DUTIES_KEY,
        context.getHandler(),
      ) ?? [];
    const req = context.switchToHttp().getRequest<RoleScopedRequest>();
    const userId = requestGrantPrincipalId(req);
    const tenantId = requestTenantId(req);
    assertNoSuppliedTenantMismatch(req as never, tenantId, userId, this.logger);
    const proven = mfaProven(req, userId);
    const now = new Date();
    const schools = new Set<string>();
    let stepUp: DomainException | undefined;
    for (const duty of duties) {
      for (const family of FINANCE_GOVERNANCE_FAMILIES) {
        const capability = `finance.governance.${family.toLowerCase()}.${duty}`;
        try {
          const held = await schoolsHolding(
            tenantId,
            userId,
            capability,
            now,
            this.prisma,
            proven,
          );
          held.forEach((school) => schools.add(school));
        } catch (error) {
          if (
            !(error instanceof DomainException) ||
            error.code !== ErrorCode.SECURITY_STEP_UP_REQUIRED
          )
            throw error;
          stepUp = error;
        }
      }
    }
    if (schools.size === 0) {
      if (stepUp) throw stepUp;
      this.logger.warn(`denied duties=${duties.join('|') || 'undeclared'}`);
      throw financeForbidden('An institution-named grant is required.');
    }
    req.tenantId = tenantId;
    req.organizationScope = {
      tenantWide: false,
      organizationIds: [...schools],
    };
    return true;
  }
}
