import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { readSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { type RoleScopedRequest } from '../../auth/roles.guard';
import { isImpersonatedRequest } from '../../common/request-identity';
import { type PayrollCapability } from '../../common/capabilities/payroll.capabilities';

export const PAYROLL_CAPABILITY_REQUIRED = 'payroll.capability_required';
const PAYROLL_CAPABILITY_KEY = 'payroll:capabilities';

/** Route needs ANY ONE of these capabilities, held at the employer school. */
export const RequiresPayrollCapability = (
  ...capabilities: PayrollCapability[]
) => SetMetadata(PAYROLL_CAPABILITY_KEY, capabilities);

/** Injection token for the payroll grant source (OWNER-GRANT-001). */
export const PAYROLL_GRANT_SOURCE = Symbol('PAYROLL_GRANT_SOURCE');

/**
 * Where grants live. `principalId` is the real actor (the caller refuses
 * impersonation first) and `secondFactorVerified` is this session's proof.
 */
export interface PayrollGrantSource {
  /** The schools where the capability is held now; none means no authority. */
  schoolsHolding(input: {
    tenantId: string;
    principalId: string;
    capability: PayrollCapability;
    secondFactorVerified: boolean;
  }): Promise<string[]>;
  /** What is held at one school; an unproved second factor leaves it out. */
  capabilitiesAt(input: {
    tenantId: string;
    principalId: string;
    organizationId: string;
    secondFactorVerified: boolean;
  }): Promise<string[]>;
}

/** Grants nothing; the default of tests that admit no one. */
@Injectable()
export class DenyAllPayrollGrantSource implements PayrollGrantSource {
  schoolsHolding(): Promise<string[]> {
    return Promise.resolve([]);
  }

  capabilitiesAt(): Promise<string[]> {
    return Promise.resolve([]);
  }
}

/** The provider-verified second factor of this request's session, or none. */
export function payrollSecondFactor(request: object): boolean {
  return readSnapshot(request)?.assurance === 'aal2';
}

/**
 * Capability guard for payroll routes. A route without a declared capability,
 * a caller without a grant and a role label alone are all refused. The schools
 * where a declared capability is held become the request's school scope.
 */
@Injectable()
export class PayrollCapabilityGuard implements CanActivate {
  private readonly logger = new Logger(PayrollCapabilityGuard.name);

  constructor(
    private readonly reflector: Reflector,
    @Inject(PAYROLL_GRANT_SOURCE) private readonly grants: PayrollGrantSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<PayrollCapability[]>(
      PAYROLL_CAPABILITY_KEY,
      [context.getHandler(), context.getClass()],
    );
    const request = context.switchToHttp().getRequest<RoleScopedRequest>();
    const tenantId = request.user?.tenant_id;
    const principalId = request.user?.sub;
    if (
      !required?.length ||
      !tenantId ||
      !principalId ||
      // A grant is read by subject: never lent to an impersonator.
      isImpersonatedRequest(request)
    ) {
      this.logger.warn(
        'payroll access denied: no capability policy or identity',
      );
      throw new ForbiddenException({ code: PAYROLL_CAPABILITY_REQUIRED });
    }
    const secondFactorVerified = payrollSecondFactor(request);
    const schools = new Set<string>();
    for (const capability of required) {
      const held = await this.grants.schoolsHolding({
        tenantId,
        principalId,
        capability,
        secondFactorVerified,
      });
      held.forEach((school) => schools.add(school));
    }
    if (schools.size === 0) {
      this.logger.warn('payroll access denied: capability not granted');
      throw new ForbiddenException({ code: PAYROLL_CAPABILITY_REQUIRED });
    }
    request.organizationScope = {
      tenantWide: false,
      organizationIds: [...schools],
    };
    return true;
  }
}
