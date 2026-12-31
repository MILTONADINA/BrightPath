import { Injectable } from '@nestjs/common';
import { ICT_CAPABILITY } from '../common/capabilities/ict-support.capabilities';
import { StoredIctGrantSource } from './tickets/stored-ict-grant-source';

/**
 * Feature 30 FR-073: the device, service-inventory and integration modules read
 * the same stored named school grants as the ticket desk, each for its own
 * capabilities. Duty pairs are refused at issue by the school catalogue.
 */
@Injectable()
export class StoredIctDeviceGrantSource extends StoredIctGrantSource {
  protected override readonly capabilities: readonly string[] = [
    ICT_CAPABILITY.INVENTORY_READ,
    ICT_CAPABILITY.INVENTORY_WRITE,
  ];
}

@Injectable()
export class StoredIctAdminGrantSource extends StoredIctGrantSource {
  protected override readonly capabilities: readonly string[] = [
    ICT_CAPABILITY.SERVICE_READ,
    ICT_CAPABILITY.SERVICE_WRITE,
    ICT_CAPABILITY.INTEGRATION_PROPOSE,
    ICT_CAPABILITY.INTEGRATION_REVIEW,
    ICT_CAPABILITY.INTEGRATION_APPLY,
  ];
}
