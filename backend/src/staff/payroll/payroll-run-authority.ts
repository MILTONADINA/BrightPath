import { Inject, Injectable } from '@nestjs/common';
import { canonicalSchoolId } from '../../auth/canonical-ids.helper';
import { PAYROLL_CAPABILITIES } from '../../common/capabilities/payroll.capabilities';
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

  async capabilitiesOf(
    actor: { tenantId: string; principalId: string },
    run: { organizationId: string },
  ): Promise<string[]> {
    const school = canonicalSchoolId(run.organizationId);
    const held: string[] = [];
    for (const capability of PAYROLL_CAPABILITIES) {
      const schools = await this.grants.schoolsHolding({
        tenantId: actor.tenantId,
        principalId: actor.principalId,
        capability,
      });
      if (schools.some((id) => canonicalSchoolId(id) === school))
        held.push(capability);
    }
    return held;
  }
}
