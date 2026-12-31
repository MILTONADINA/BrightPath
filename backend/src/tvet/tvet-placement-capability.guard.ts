import { releaseOnStepUp } from '../common/errors/step-up-refusal.exception';
import { Injectable } from '@nestjs/common';
import { TvetPlacementCapability } from '../common/capabilities/tvet-placement.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { logPlacementDenial } from './tvet-placement-conflict.helper';

export interface PlacementGrantQuery {
  tenantId: string;
  actorId: string;
  /** The placement's leaf school (ADR-006), derived server-side. */
  organizationId: string;
  /**
   * What the capability is exercised for, when the grant is narrower than the
   * capability: for placement.assessment.record this is the assessor role
   * label, so each required role is authorized independently.
   */
  scope?: string;
}

/**
 * Source of capability grants for placement operations. No grant source
 * exists on this branch yet (OWNER-GRANT-001), so the only provided
 * implementation grants nothing.
 */
export abstract class PlacementGrantSource {
  abstract granted(
    query: PlacementGrantQuery,
  ): Promise<readonly TvetPlacementCapability[]>;

  /** Throws the step-up refusal when only the second factor is missing. */
  requireFactor?(
    query: PlacementGrantQuery,
    capability: TvetPlacementCapability,
  ): Promise<void>;
}

@Injectable()
export class DenyAllPlacementGrantSource extends PlacementGrantSource {
  granted(): Promise<readonly TvetPlacementCapability[]> {
    return Promise.resolve([]);
  }
}

/**
 * Deny by default: throws PLACEMENT.CAPABILITY.UNGRANTED unless the grant
 * source reports the capability for this actor in this school. The denial is
 * logged with the operation and code only (CLAUDE.md rule 8).
 */
export async function assertPlacementCapability(
  source: PlacementGrantSource,
  query: PlacementGrantQuery,
  capability: TvetPlacementCapability,
): Promise<void> {
  const granted = await source.granted(query);
  if (granted.includes(capability)) return;
  // A holder who only lacks the second factor is asked for it, not told no.
  await source.requireFactor?.(query, capability).catch(releaseOnStepUp);
  logPlacementDenial(capability, ErrorCode.PLACEMENT_CAPABILITY_UNGRANTED);
  throw new DomainException(
    ErrorCode.PLACEMENT_CAPABILITY_UNGRANTED,
    'This operation is not granted to the actor for this school',
    { capability, scope: query.scope ?? null },
  );
}
