import { Injectable } from '@nestjs/common';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import { schoolsHolding } from '../auth/role-grants/school-capability-schools.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  CohortExportGrantQuestion,
  CohortExportStoredGrants,
} from './cohort-export-ports';

/**
 * Feature 52 grant source over the one school-capability reader (feature 30
 * FR-072): stored named grants only, no role label.
 */
@Injectable()
export class StoredCohortExportGrants implements CohortExportStoredGrants {
  constructor(private readonly prisma: PrismaService) {}

  holds(
    q: CohortExportGrantQuestion & { organizationId: string },
  ): Promise<boolean> {
    return holdsCapability(
      q.tenantId,
      q.organizationId,
      q.capability,
      q.userId,
      new Date(),
      this.prisma,
      q.secondFactorVerified,
    );
  }

  schoolsHolding(q: CohortExportGrantQuestion): Promise<string[]> {
    return schoolsHolding(
      q.tenantId,
      q.userId,
      q.capability,
      new Date(),
      this.prisma,
      q.secondFactorVerified,
    );
  }
}
