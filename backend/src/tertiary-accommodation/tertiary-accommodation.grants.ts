import { Injectable } from '@nestjs/common';
import type { TertiaryAccommodationCapability } from '../common/capabilities/tertiary-accommodation.capabilities';

/**
 * In which leaf schools of the tenant does the principal hold the capability.
 * Only exam grants are connected. No exam permission authorizes a hostel.
 */
export abstract class TertiaryAccommodationGrants {
  abstract schoolsWith(
    tenantId: string,
    principalId: string,
    capability: TertiaryAccommodationCapability,
  ): Promise<string[]>;
}

@Injectable()
export class DenyAllTertiaryAccommodationGrants extends TertiaryAccommodationGrants {
  schoolsWith(): Promise<string[]> {
    return Promise.resolve([]);
  }
}
