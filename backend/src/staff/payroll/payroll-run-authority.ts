import { Inject, Injectable } from '@nestjs/common';
import {
  PAYROLL_GRANT_SOURCE,
  type PayrollGrantSource,
} from './payroll-capability.guard';

/** The school-named approver of a payroll run or correction (feature 30). */
export const PAYROLL_APPROVER_FAMILY = 'payroll.run_approval';

/**
 * D29-APPROVER: what the actor holds at the stored run's school, read from the
 * payroll grant source. Nothing a run request carried is consulted.
 */
@Injectable()
export class PayrollRunAuthority {
  constructor(
    @Inject(PAYROLL_GRANT_SOURCE) private readonly grants: PayrollGrantSource,
  ) {}

  capabilitiesOf(
    actor: {
      tenantId: string;
      principalId: string;
      secondFactorVerified?: boolean;
    },
    run: { organizationId: string },
  ): Promise<string[]> {
    return this.grants.capabilitiesAt({
      tenantId: actor.tenantId,
      principalId: actor.principalId,
      organizationId: run.organizationId,
      secondFactorVerified: actor.secondFactorVerified === true,
    });
  }
}
