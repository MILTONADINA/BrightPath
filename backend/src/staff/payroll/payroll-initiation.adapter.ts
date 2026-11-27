import { Injectable } from '@nestjs/common';

/**
 * Provider initiation port (FR-015, FR-016). Only the sandbox adapter is bound
 * here; a live bank or payment provider needs its own admitted, profile-enabled
 * binding. The effect id is server-issued and is the provider idempotency key.
 * `NO_RESPONSE` and a thrown error both mean the response was lost: the caller
 * must treat the effect as indeterminate and must never call again for it.
 */
export interface PayrollInitiationRequest {
  readonly effectId: string;
  readonly instructionId: string;
  readonly amount: string;
  readonly currency: string;
}

export type PayrollInitiationOutcome =
  { status: 'ACCEPTED_FOR_PROCESSING' } | { status: 'NO_RESPONSE' };

export abstract class PayrollInitiationAdapter {
  abstract initiate(
    request: PayrollInitiationRequest,
  ): PayrollInitiationOutcome;
}

/** Sandbox provider: acknowledges processing; creates no bank or wage effect. */
@Injectable()
export class SandboxInitiationAdapter extends PayrollInitiationAdapter {
  initiate(): PayrollInitiationOutcome {
    return { status: 'ACCEPTED_FOR_PROCESSING' };
  }
}
