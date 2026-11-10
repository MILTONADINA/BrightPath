import { ConductGateError } from './conduct-errors';

/**
 * FR-017 (BP-BLUEPRINT-0746-001) / US-60.7. Current competent rights and
 * safeguarding policy governs. Local custom never bypasses disability rights,
 * safe advocacy or safeguarding escalation, and restorative participation is
 * voluntary and non-retaliatory.
 */
export const PROTECTED_RIGHTS = [
  'disability_accommodation',
  'safe_advocacy',
  'safeguarding_escalation',
] as const;

export type ProtectedRight = (typeof PROTECTED_RIGHTS)[number];

export function assertRightsGovern(input: {
  protectedRight: string | null;
  invokedLocalCustom: boolean;
}): void {
  const isProtected =
    input.protectedRight !== null &&
    (PROTECTED_RIGHTS as readonly string[]).includes(input.protectedRight);
  if (isProtected && input.invokedLocalCustom) {
    throw new ConductGateError(
      'LOCAL_CUSTOM_BYPASS',
      'Local custom cannot bypass a protected right or safeguarding escalation',
    );
  }
}

export interface RestorativeRequest {
  participation: 'voluntary' | 'required';
  restorativeOptionAvailable: boolean;
  /** A learner who declined must not be penalised for declining. */
  declinedPreviously: boolean;
  retaliatedAfterDecline: boolean;
}

export function assertRestorativeVoluntary(input: RestorativeRequest): void {
  if (input.participation === 'required') {
    throw new ConductGateError(
      'RESTORATIVE_COERCED',
      'Restorative participation cannot be required',
    );
  }
  if (input.declinedPreviously && input.retaliatedAfterDecline) {
    throw new ConductGateError(
      'RETALIATION',
      'Declining restorative participation cannot be penalised',
    );
  }
}
