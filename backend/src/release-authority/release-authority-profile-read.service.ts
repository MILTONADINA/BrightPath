import { Inject, Injectable, Logger } from '@nestjs/common';
import { verifyInstalledBootPolicy } from './installed-boot-policy.helper';
import { profileOpensOperation } from './release-authority-decision.helper';
import { resolveCohort, selectProfile } from './profile-selector.helper';
import {
  RELEASE_AUTHORITY_BOOT,
  type ReleaseAuthorityBootSource,
} from './release-authority-gate.helper';
import {
  admittedRequirements,
  installedCandidates,
  isInstalledBootSource,
  tenantCandidates,
  type AdmittedProfileView,
  type AdmittedProfilesRead,
  type ScopedCandidates,
} from './release-authority-profile-read.helper';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import {
  trustedSelectable,
  type BootTrust,
} from './release-authority-trust.helper';
import {
  deploymentTargetKey,
  type ReleaseAuthoritySnapshot,
  type SelectableManifest,
} from './release-authority.types';

/**
 * ADR-007 (Proposed) read-only view of the profiles the operation gate would
 * select for each exact scope of one tenant. It uses the SAME trust path as
 * ReleaseAuthorityGate.decide: the installed boot policy re-verified against
 * its anchor, the durable snapshot read afresh (no cache), trustedSelectable
 * (policy digest, running artifact, signature quorum of the stored bytes),
 * exact scope + surface filtering, the current cohort and selectProfile. Any
 * missing installation, failed verification, unreadable store or fence
 * advance during the read answers `ok: false`; the caller must then behave
 * exactly as if nothing were signed. It never writes and never widens.
 */
@Injectable()
export class ReleaseAuthorityProfileReader {
  private readonly logger = new Logger(ReleaseAuthorityProfileReader.name);

  constructor(
    private readonly store: ReleaseAuthorityStore,
    @Inject(RELEASE_AUTHORITY_BOOT)
    private readonly boot: ReleaseAuthorityBootSource,
  ) {}

  /** True only for a boot source installed from a verified, recorded AC-012 receipt. */
  installed(): boolean {
    return isInstalledBootSource(this.boot);
  }

  async admittedProfiles(tenantId: string): Promise<AdmittedProfilesRead> {
    if (!tenantId) return this.refuse('TENANT_UNKNOWN');
    return this.readGroups((trusted, trust) =>
      tenantCandidates(trusted, trust, tenantId),
    );
  }

  /**
   * ADR-007 platform scope: the verified profiles installed on this deployment,
   * across every tenant and school scope, each selected for its own exact scope
   * exactly as admittedProfiles selects one tenant's. A principal with no tenant
   * has no tenant profile, but the release authority still decides whether any
   * profile is installed and what the installed ones publish on a surface.
   */
  async admittedInstalledProfiles(): Promise<AdmittedProfilesRead> {
    return this.readGroups(installedCandidates);
  }

  /**
   * INV-AUTHZ-344: whether the ENABLED signed PUBLICATION profile (the tier the
   * reads above skip) opens this exact execution id. Answers false on any
   * failure. Presentation only: the gate still decides each request.
   */
  publicationOpens(executionId: string): Promise<boolean> {
    return profileOpensOperation(
      { boot: this.boot, store: this.store },
      executionId,
    );
  }

  private async readGroups(
    groups: (
      trusted: readonly SelectableManifest[],
      trust: BootTrust,
    ) => ScopedCandidates[],
  ): Promise<AdmittedProfilesRead> {
    const { policy_bytes, anchor_digest, observation, catalogue, target } =
      this.boot;
    const artifact = this.boot.artifact_manifest_digest;
    const verdict = verifyInstalledBootPolicy(
      policy_bytes,
      anchor_digest,
      observation,
    );
    if (!verdict.ok)
      return this.refuse(verdict.findings[0] ?? 'BOOT_POLICY_INVALID');
    if (!catalogue || !target || !artifact)
      return this.refuse('DEPLOYMENT_IDENTITY_UNKNOWN');
    const targetKey = deploymentTargetKey(target);
    const trust: BootTrust = {
      policy: verdict.policy,
      policy_digest: verdict.policy_digest,
      artifact_manifest_digest: artifact,
    };
    try {
      const snapshot = await this.store.snapshot(targetKey);
      const trusted = trustedSelectable(snapshot.manifests, trust);
      const profiles: AdmittedProfileView[] = [];
      for (const group of groups(trusted, trust)) {
        const selected = await this.select(targetKey, snapshot, group);
        if (!selected) continue;
        profiles.push({
          scope: group.scope,
          surface: group.surface,
          requirements: admittedRequirements(selected, trust, catalogue.ids),
        });
      }
      if ((await this.store.generation(targetKey)) !== snapshot.generation)
        return this.refuse('FENCE_ADVANCED');
      return { ok: true, profiles };
    } catch {
      return this.refuse('AUTHORITY_STORE_UNAVAILABLE');
    }
  }

  private async select(
    targetKey: string,
    snapshot: ReleaseAuthoritySnapshot,
    group: ReturnType<typeof tenantCandidates>[number],
  ) {
    const tenantId = group.scope.tenant_id;
    const schoolId =
      group.scope.kind === 'SCHOOL' ? group.scope.leaf_school_id : null;
    const assignments = await this.store.cohortAssignments(
      targetKey,
      tenantId,
      schoolId,
    );
    const cohort = resolveCohort(
      assignments,
      { tenant_id: tenantId, school_id: schoolId },
      snapshot.now,
    );
    const selection = selectProfile(
      { target_key: targetKey, cohort, now: snapshot.now },
      group.manifests,
    );
    return selection.selected ? selection.manifest : null;
  }

  private refuse(reason: string): AdmittedProfilesRead {
    // Reason code only; never identifiers, digests or key material.
    this.logger.log(
      `release_authority_profile_read_refused{reason=${reason.split(':')[0]}}`,
    );
    return { ok: false, reason };
  }
}
