import { Injectable } from '@nestjs/common';
import { schoolsHolding } from '../auth/role-grants/school-capability-schools.helper';
import type { TertiaryAccommodationCapability } from '../common/capabilities/tertiary-accommodation.capabilities';
import { PrismaService } from '../prisma/prisma.service';

/** In which leaf schools of the tenant does the principal hold the capability. */
export abstract class TertiaryAccommodationGrants {
  abstract schoolsWith(
    tenantId: string,
    principalId: string,
    capability: TertiaryAccommodationCapability,
  ): Promise<string[]>;
}

/** Stored named school grants only (feature 30 FR-072); no role label. */
@Injectable()
export class StoredTertiaryAccommodationGrants extends TertiaryAccommodationGrants {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  schoolsWith(
    tenantId: string,
    principalId: string,
    capability: TertiaryAccommodationCapability,
  ): Promise<string[]> {
    return schoolsHolding(
      tenantId,
      principalId,
      capability,
      new Date(),
      this.prisma,
    );
  }
}
