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
import type {
  PublicationProfile,
  ReleaseDecision,
  ReleaseDenialReason,
} from './release-envelope.types';

/**
 * INV-AUTHZ-031 / INV-AUTHZ-032 — the ADR-007 §7 operation gate, stage one
 * (publication context, before authentication). Each term of the conjunction
 * is checked in order and any failure denies. While the reviewed activation
 * lock is closed the decision is made synchronously, before any trust-root or
 * control-plane read, so a deployed runtime behaves exactly as containment
 * did. Stage two (tenant and school selection after authentication, and the
 * fence recheck before the handler and the first response byte) is not built
 * yet, so stage one admits only PUBLICATION-scope operations under any
 * manifest. A failing source denies with a typed reason; it never throws.
 */
export type {
  ReleaseDecision,
  ReleaseDenialReason,
} from './release-envelope.types';

const deny = (reason: ReleaseDenialReason): ReleaseDecision => ({
  admitted: false,
  reason,
});

const publicationScoped = (id: string): boolean =>
  classificationFor(OPERATION_CLASSIFICATIONS, id)?.scope === 'PUBLICATION';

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

  /**
   * INV-AUTHZ-033: the sorted enabled set of the manifest this request was
   * admitted under, or null when the lock is closed or that exact manifest and
   * generation are no longer the current selection (fence recheck).
   */
  async admittedOperations(
    decision: ReleaseDecision,
  ): Promise<readonly string[] | null> {
    if (RELEASE_ENVELOPE_ACTIVATION !== 'OPEN_ADR_007_ACCEPTED') return null;
    if (!decision.admitted) return null;
    const profile = await this.publicationProfile();
    if (
      typeof profile === 'string' ||
      profile.stagedLive ||
      profile.record.manifest.digest !== decision.manifestDigest ||
      profile.generation !== decision.generation
    ) {
      return null;
    }
    // Only what stage one can admit: never advertise a refused operation.
    return [...profile.record.manifest.enabledOperations]
      .filter((id) => publicationScoped(id))
      .sort();
  }

  private async decide(
    className: string,
    handlerName: string,
  ): Promise<ReleaseDecision> {
    const entry = lookupHttpOperation(
      operationCatalogue(),
      className,
      handlerName,
    ) as CatalogueEntry;
    const profile = await this.publicationProfile();
    if (typeof profile === 'string') return deny(profile);
    if (profile.controlPlane.has(entry.id)) {
      return deny('CONTROL_PLANE_OPERATION');
    }
    const { record } = profile;
    if (!record.manifest.enabledOperations.has(entry.id)) {
      return deny('OPERATION_NOT_ENABLED');
    }
    // Stage two does not exist, so TENANT and SCHOOL scope are never decided
    // from this unscoped context, whether or not a cohort is staged.
    if (!publicationScoped(entry.id)) return deny('REQUIRES_PRINCIPAL_SCOPE');
    return {
      admitted: true,
      operationId: entry.id,
      manifestDigest: record.manifest.digest,
      generation: profile.generation,
    };
  }

  private async publicationProfile(): Promise<
    PublicationProfile | ReleaseDenialReason
  > {
    try {
      return await this.readPublicationProfile();
    } catch (error) {
      const kind = error instanceof Error ? error.name : typeof error;
      this.logger.error(`Release authority source failed (${kind})`);
      return 'RELEASE_SOURCE_FAILED';
    }
  }

  private async readPublicationProfile(): Promise<
    PublicationProfile | ReleaseDenialReason
  > {
    const identity = this.sources.deploymentIdentity();
    if (!identity) return 'DEPLOYMENT_IDENTITY_UNAVAILABLE';
    const trust = this.sources.bootPolicy();
    if (trust.state === 'NO_TRUST_ROOT') return 'TRUST_ROOT_UNAVAILABLE';
    if (trust.state === 'INVALID') return 'TRUST_ROOT_INVALID';
    const snapshot = await this.sources
      .controlPlaneSnapshot()
      .catch((): null => null);
    if (!snapshot) return 'CONTROL_PLANE_UNAVAILABLE';
    const now = this.sources.now();
    const records = admitControlPlaneRecords(
      snapshot,
      trust.policy,
      operationCatalogue(),
      identity,
      now,
    );
    if (!records) return 'CONTROL_PLANE_INADMISSIBLE';
    const selection = selectManifest(records, { cohort: null, now });
    if (selection.kind === 'AMBIGUOUS') return 'AMBIGUOUS_PROFILE';
    if (selection.kind === 'NONE') return 'NO_SELECTABLE_PROFILE';
    if (selection.record.generation > snapshot.generation) return 'FENCE_STALE';
    return {
      record: selection.record,
      generation: snapshot.generation,
      stagedLive: hasLiveStagedManifest(records, now),
      controlPlane: trust.policy.controlPlaneOperations,
    };
  }
}
