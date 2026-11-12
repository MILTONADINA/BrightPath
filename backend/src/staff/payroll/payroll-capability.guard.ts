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
import { type RoleScopedRequest } from '../../auth/roles.guard';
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
 * Where grants live. The answer is always the employer schools where the
 * principal holds the capability now; an empty list means no authority.
 */
export interface PayrollGrantSource {
  schoolsHolding(input: {
    tenantId: string;
    principalId: string;
    capability: PayrollCapability;
  }): Promise<string[]>;
}

/** Production default: no grant source exists yet, so nothing is granted. */
@Injectable()
export class DenyAllPayrollGrantSource implements PayrollGrantSource {
  schoolsHolding(): Promise<string[]> {
    return Promise.resolve([]);
  }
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
    if (!required?.length || !tenantId || !principalId) {
      this.logger.warn(
        'payroll access denied: no capability policy or identity',
      );
      throw new ForbiddenException({ code: PAYROLL_CAPABILITY_REQUIRED });
    }
    const schools = new Set<string>();
    for (const capability of required) {
      const held = await this.grants.schoolsHolding({
        tenantId,
        principalId,
        capability,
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
