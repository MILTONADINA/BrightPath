import { Injectable } from '@nestjs/common';
import type { TertiaryAccommodationCapability } from '../common/capabilities/tertiary-accommodation.capabilities';

/**
 * In which leaf schools of the tenant does the principal hold the capability.
 * `secondFactor` is what the guard read from this request's own session.
 */
export abstract class TertiaryAccommodationGrants {
  abstract schoolsWith(
    tenantId: string,
    principalId: string,
    capability: TertiaryAccommodationCapability,
    secondFactor?: boolean,
  ): Promise<string[]>;
}

@Injectable()
export class DenyAllTertiaryAccommodationGrants extends TertiaryAccommodationGrants {
  schoolsWith(): Promise<string[]> {
    return Promise.resolve([]);
  }
}
