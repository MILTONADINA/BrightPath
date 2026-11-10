import { ConflictException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { effectDigest } from '../clinical-effects/clinical-effect.contract';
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
  effect_digest: string;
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
 * FR-011 effect digest for one screening write. It binds the operation, actor,
 * school, intent, learner, observation group, base version and the measured content.
 */
export function screeningDigest(
  operation: 'clinical-screening.record' | 'clinical-screening.correct',
  binding: {
    tenantId: string;
    organizationId: string;
    actorId: string;
    intentId: string;
  },
  learnerId: string,
  groupId: string,
  baseVersionNo: number,
  dto: ScreeningPayload,
): string {
  return effectDigest(operation, binding, {
    learner_id: learnerId,
    observation_group_id: groupId,
    base_version_no: baseVersionNo,
    protocol_id: dto.protocol_id,
    protocol_version: dto.protocol_version,
    measured_value: dto.measured_value,
    measured_unit: dto.measured_unit,
  });
}

/** Digest of a new observation. The group id is minted server-side, so it is not bound. */
export function recordScreeningDigest(
  tenantId: string,
  organizationId: string,
  actorId: string,
  learnerId: string,
  dto: ScreeningPayload & { intent_id: string },
): string {
  return screeningDigest(
    'clinical-screening.record',
    { tenantId, organizationId, actorId, intentId: dto.intent_id },
    learnerId,
    '',
    0,
    dto,
  );
}

/** Digest of a correction: binds the observation group and the base version read. */
export function correctionScreeningDigest(
  tenantId: string,
  organizationId: string,
  actorId: string,
  learnerId: string,
  groupId: string,
  dto: ScreeningPayload & { intent_id: string; base_version_no: number },
): string {
  return screeningDigest(
    'clinical-screening.correct',
    { tenantId, organizationId, actorId, intentId: dto.intent_id },
    learnerId,
    groupId,
    dto.base_version_no,
    dto,
  );
}

/**
 * A replayed intent returns the original; a reused intent for another write
 * conflicts (the write is refused, the original is not altered).
 */
export function assertSameScreeningDigest(
  prior: ObservationRow,
  digest: string,
): void {
  if (prior.effect_digest !== digest) {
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

/** Persists one observation version. A lost unique-key race is a conflict, not a success. */
export async function persistObservation(
  prisma: PrismaService,
  data: Parameters<
    PrismaService['clinical_screening_observations']['create']
  >[0]['data'],
): Promise<ObservationRow> {
  try {
    return await prisma.clinical_screening_observations.create({
      data,
    });
  } catch (error) {
    // Concurrent correction of the same version: the unique key refuses the second.
    if ((error as { code?: string })?.code === 'P2002') {
      throw new ConflictException(
        'Observation changed concurrently; reload the current version',
      );
    }
    throw error;
  }
}
