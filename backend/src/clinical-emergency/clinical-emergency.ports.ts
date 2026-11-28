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
  currentWindow(): Promise<{ windowId: string } | null> {
    return Promise.resolve(null);
  }
}

export const EMERGENCY_DISPATCH_PORT = 'EMERGENCY_DISPATCH_PORT';

/** Outcome of handing an emergency action to a dispatch adapter (FR-011). */
export type EmergencyDispatchState = 'sent' | 'refused' | 'indeterminate';

/**
 * Optional outbound dispatch of an emergency action. The spec never reports
 * automatically (Blueprint 12.7), so dispatch exists only where an adapter is
 * configured; the service never retries it.
 */
export interface EmergencyDispatchPort {
  dispatch(input: {
    tenantId: string;
    organizationId: string;
    intentId: string;
  }): Promise<EmergencyDispatchState>;
}

/** Fail closed: no dispatch adapter means the outcome is unknown, never sent. */
@Injectable()
export class UnconfiguredEmergencyDispatch implements EmergencyDispatchPort {
  dispatch(): Promise<EmergencyDispatchState> {
    return Promise.resolve('indeterminate');
  }
}
