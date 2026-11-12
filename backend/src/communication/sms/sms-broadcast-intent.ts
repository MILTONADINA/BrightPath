import { ForbiddenException } from '@nestjs/common';

export const SMS_BROADCAST_INTENTS = ['routine', 'emergency'] as const;

export type SmsBroadcastIntent = (typeof SMS_BROADCAST_INTENTS)[number];

export const SMS_EMERGENCY_INTENT_NOT_ADMITTED =
  'SMS_EMERGENCY_INTENT_NOT_ADMITTED';

/**
 * features/feature-09 FR-003 / BP-BLUEPRINT-0479-R03 and BP-BLUEPRINT-0281-R02. An
 * ordinary SMS broadcast flag cannot manufacture emergency authority: the 'emergency'
 * intent used to relax consent (fail open on a consent-lookup failure). Emergency
 * communication is only the separately activated workflow in communication/emergency,
 * which is not admitted, so an emergency-marked ordinary broadcast is refused before
 * any recipient is materialised or any provider effect happens.
 */
export function assertSmsIntentCarriesNoEmergencyAuthority(
  intent: SmsBroadcastIntent,
): void {
  if (intent === 'emergency') {
    throw new ForbiddenException(SMS_EMERGENCY_INTENT_NOT_ADMITTED);
  }
}
