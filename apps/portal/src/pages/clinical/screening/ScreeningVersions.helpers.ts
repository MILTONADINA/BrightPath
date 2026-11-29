import { type ScreeningHoldCode } from '@/hooks/clinical/useClinicalScreening';

export const HOLD_COPY: Record<ScreeningHoldCode, string> = {
  UNIT_INVALID: "The unit isn't accepted by this protocol version.",
  PROTOCOL_UNKNOWN: "This protocol version isn't approved for your school.",
  CONSENT_MISSING: "Screening consent for this learner isn't on record.",
};
