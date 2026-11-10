import { ConflictException } from '@nestjs/common';
import type {
  ScreeningConsentPort,
  ScreeningProtocolPort,
} from './clinical-screening.ports';

/** The persisted observation fields the service reads back. */
export type ObservationRow = {
  id: string;
  organization_id: string;
  learner_id: string;
  actor_id: string;
  intent_id: string;
  observation_group_id: string;
  version_no: number;
  protocol_id: string;
  protocol_version: number;
  measured_value: { toString(): string } | number;
  measured_unit: string;
  review_state: string;
  review_reason_codes: string[];
};

export type ScreeningPayload = {
  protocol_id: string;
  protocol_version: number;
  measured_value: number;
  measured_unit: string;
};

/**
 * Review reasons are computed server-side from the consent owner and the approved
 * protocol registry; the request never supplies them (BP-HEALTH-SCREENING-001).
 */
export async function screeningReview(
  consent: ScreeningConsentPort,
  protocols: ScreeningProtocolPort,
  tenantId: string,
  organizationId: string,
  learnerId: string,
  dto: ScreeningPayload,
): Promise<{ reasons: string[]; consentReference: string | null }> {
  const granted = await consent.hasScreeningConsent({
    tenantId,
    organizationId,
    learnerId,
    protocolId: dto.protocol_id,
  });
  const units = await protocols.approvedUnits({
    tenantId,
    protocolId: dto.protocol_id,
    protocolVersion: dto.protocol_version,
  });
  const reasons: string[] = [];
  if (!granted) reasons.push('consent_missing');
  if (!units) reasons.push('protocol_version_unapproved');
  else if (!units.includes(dto.measured_unit)) reasons.push('unit_invalid');
  return {
    reasons,
    consentReference: granted?.consentReference ?? null,
  };
}

/**
 * A replayed intent returns the original; a reused intent for another write
 * conflicts (the write is refused, the original is not altered).
 */
export function assertSameScreeningIntent(
  prior: ObservationRow,
  actorId: string,
  learnerId: string,
  groupId: string,
  dto: ScreeningPayload,
): void {
  const same =
    prior.actor_id === actorId &&
    prior.learner_id === learnerId &&
    prior.observation_group_id === groupId &&
    prior.protocol_id === dto.protocol_id &&
    prior.protocol_version === dto.protocol_version &&
    Number(prior.measured_value) === dto.measured_value &&
    prior.measured_unit === dto.measured_unit;
  if (!same) {
    throw new ConflictException(
      'This intent id was used for a different screening observation',
    );
  }
}

/** The response carries the observation's own fields only: no diagnosis or exclusion. */
export function toScreeningResult(row: ObservationRow, replayed: boolean) {
  return {
    id: row.id,
    observation_group_id: row.observation_group_id,
    version_no: row.version_no,
    review_state: row.review_state,
    review_reason_codes: row.review_reason_codes,
    replayed,
  };
}
