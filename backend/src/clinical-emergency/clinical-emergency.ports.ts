import { Injectable } from '@nestjs/common';

export const EMERGENCY_WINDOW_PORT = 'EMERGENCY_WINDOW_PORT';

/**
 * The current emergency or break-glass window for an actor (feature-07 US-07.5).
 * Window grants come from the school's emergency authority policy (LB-07); until
 * that policy is supplied the port answers no window, so nobody can record.
 */
export interface EmergencyWindowPort {
  currentWindow(input: {
    tenantId: string;
    organizationId: string;
    actorId: string;
  }): Promise<{ windowId: string } | null>;
}

/** Fail closed: no emergency authority policy is configured. */
@Injectable()
export class UnconfiguredEmergencyWindow implements EmergencyWindowPort {
  async currentWindow(): Promise<{ windowId: string } | null> {
    return null;
  }
}
