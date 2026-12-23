import { Injectable } from '@nestjs/common';
import {
  capabilitiesHeldAt,
  schoolsWhereCapabilityHeld,
} from '../../auth/role-grants/school-capability-holding.helper';
import { PrismaService } from '../../prisma/prisma.service';
import type { PayrollGrantSource } from './payroll-capability.guard';

/**
 * Feature 29 D29-GRANTS: payroll authority is the stored named school grant,
 * decided by the one reader (feature 30 FR-072). An id the catalogue does not
 * list (`payroll.aggregate.read`, `payroll.payslip.read-own`) is never held.
 */
@Injectable()
export class StoredPayrollGrantSource implements PayrollGrantSource {
  constructor(private readonly prisma: PrismaService) {}

  schoolsHolding(
    input: Parameters<PayrollGrantSource['schoolsHolding']>[0],
  ): Promise<string[]> {
    return schoolsWhereCapabilityHeld(
      input.tenantId,
      input.capability,
      input.principalId,
      new Date(),
      this.prisma,
      input.secondFactorVerified,
    );
  }

  capabilitiesAt(
    input: Parameters<PayrollGrantSource['capabilitiesAt']>[0],
  ): Promise<string[]> {
    return capabilitiesHeldAt(
      input.tenantId,
      input.organizationId,
      input.principalId,
      new Date(),
      this.prisma,
      input.secondFactorVerified,
    );
  }
}
