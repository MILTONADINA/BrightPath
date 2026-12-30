import { Injectable } from '@nestjs/common';
import type { TertiaryAccommodationCapability } from '../common/capabilities/tertiary-accommodation.capabilities';

/**
 * In which leaf schools of the tenant does the principal hold the capability.
 * No grant source exists yet (OWNER-GRANT-001), so the bound implementation
 * answers none. A real source binds here; tests bind a granting double.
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
