import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  type CatalogueEntry,
  type OperationCatalogue,
  lookupHttpOperation,
  operationCatalogue,
} from './operation-catalogue';
import {
  OPERATION_CLASSIFICATIONS,
  classificationFor,
} from './operation-classifications';
import { hasLiveStagedManifest, selectManifest } from './profile-selection';
import { RELEASE_ENVELOPE_ACTIVATION } from './release-activation-lock';
import {
  RELEASE_AUTHORITY_SOURCES,
  type ReleaseAuthoritySources,
} from './release-authority-sources';
import { admitControlPlaneRecords } from './release-envelope-records.helper';

/**
 * INV-AUTHZ-031 / INV-AUTHZ-032 — the ADR-007 §7 operation gate, stage one
 * (publication context, before authentication). Each term of the conjunction
 * is checked in order and any failure denies. While the reviewed activation
 * lock is closed the decision is made synchronously, before any trust-root or
 * control-plane read, so a deployed runtime behaves exactly as containment
 * did. Stage two (tenant and school selection after authentication, and the
 * fence recheck before the first response byte) is not built yet; until it
 * exists, an operation that needs a principal scope while a staged cohort is
 * live is denied rather than decided from an unscoped context.
 */
export type ReleaseDenialReason =
  | 'CATALOGUE_CORRUPT'
  | 'OPERATION_NOT_CATALOGUED'
  | 'ACTIVATION_LOCKED'
  | 'DEPLOYMENT_IDENTITY_UNAVAILABLE'
  | 'TRUST_ROOT_UNAVAILABLE'
  | 'TRUST_ROOT_INVALID'
  | 'CONTROL_PLANE_OPERATION'
  | 'CONTROL_PLANE_UNAVAILABLE'
  | 'CONTROL_PLANE_INADMISSIBLE'
  | 'NO_SELECTABLE_PROFILE'
  | 'AMBIGUOUS_PROFILE'
  | 'OPERATION_NOT_ENABLED'
  | 'REQUIRES_PRINCIPAL_SCOPE'
  | 'FENCE_STALE';

export type ReleaseDecision =
  | {
      readonly admitted: true;
      readonly operationId: string;
      readonly manifestDigest: string;
      readonly generation: number;
    }
  | { readonly admitted: false; readonly reason: ReleaseDenialReason };

const deny = (reason: ReleaseDenialReason): ReleaseDecision => ({
  admitted: false,
  reason,
});

@Injectable()
export class ReleaseEnvelopeService {
  private readonly logger = new Logger(ReleaseEnvelopeService.name);

  constructor(
    @Inject(RELEASE_AUTHORITY_SOURCES)
    private readonly sources: ReleaseAuthoritySources,
  ) {}

  /** Synchronous refusal: catalogue integrity, membership, then the lock. */
  precheck(className: string, handlerName: string): ReleaseDecision | null {
    let catalogue: OperationCatalogue;
    try {
      catalogue = operationCatalogue();
    } catch {
      this.logger.error('Release catalogue is corrupt; refusing operation');
      return deny('CATALOGUE_CORRUPT');
    }
    if (!lookupHttpOperation(catalogue, className, handlerName)) {
      this.logger.warn('Refused an uncatalogued handler (stale deployment?)');
      return deny('OPERATION_NOT_CATALOGUED');
    }
    if (RELEASE_ENVELOPE_ACTIVATION !== 'OPEN_ADR_007_ACCEPTED') {
      return deny('ACTIVATION_LOCKED');
    }
    return null;
  }

  async admitAtIngress(
    className: string,
    handlerName: string,
  ): Promise<ReleaseDecision> {
    const early = this.precheck(className, handlerName);
    if (early) return early;
    const decision = await this.decide(className, handlerName);
    if (!decision.admitted) {
      this.logger.warn(
        `Release envelope denied an operation: ${decision.reason}`,
      );
    }
    return decision;
  }

  private async decide(
    className: string,
    handlerName: string,
  ): Promise<ReleaseDecision> {
    const catalogue = operationCatalogue();
    const entry = lookupHttpOperation(
      catalogue,
      className,
      handlerName,
    ) as CatalogueEntry;
    const identity = this.sources.deploymentIdentity();
    if (!identity) return deny('DEPLOYMENT_IDENTITY_UNAVAILABLE');
    const trust = this.sources.bootPolicy();
    if (trust.state === 'NO_TRUST_ROOT') return deny('TRUST_ROOT_UNAVAILABLE');
    if (trust.state === 'INVALID') return deny('TRUST_ROOT_INVALID');
    if (trust.policy.controlPlaneOperations.has(entry.id)) {
      return deny('CONTROL_PLANE_OPERATION');
    }
    const snapshot = await this.sources
      .controlPlaneSnapshot()
      .catch((): null => null);
    if (!snapshot) return deny('CONTROL_PLANE_UNAVAILABLE');
    const now = this.sources.now();
    const records = admitControlPlaneRecords(
      snapshot,
      trust.policy,
      catalogue,
      identity,
      now,
    );
    if (!records) return deny('CONTROL_PLANE_INADMISSIBLE');
    const selection = selectManifest(records, { cohort: null, now });
    if (selection.kind === 'AMBIGUOUS') return deny('AMBIGUOUS_PROFILE');
    if (selection.kind === 'NONE') return deny('NO_SELECTABLE_PROFILE');
    const { record } = selection;
    if (!record.manifest.enabledOperations.has(entry.id)) {
      return deny('OPERATION_NOT_ENABLED');
    }
    const scope = classificationFor(OPERATION_CLASSIFICATIONS, entry.id)?.scope;
    if (scope !== 'PUBLICATION' && hasLiveStagedManifest(records, now)) {
      return deny('REQUIRES_PRINCIPAL_SCOPE');
    }
    if (record.generation > snapshot.generation) return deny('FENCE_STALE');
    return {
      admitted: true,
      operationId: entry.id,
      manifestDigest: record.manifest.digest,
      generation: snapshot.generation,
    };
  }
}
