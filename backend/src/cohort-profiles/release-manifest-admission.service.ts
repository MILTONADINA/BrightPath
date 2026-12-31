import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { Inject, Injectable } from '@nestjs/common';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  parseManifest,
  verifyReleaseManifest,
  type ReleaseVerificationCode,
} from '../common/release-manifest-verifier';
import {
  RELEASE_TRUST_REGISTRY,
  type ReleaseTrustRegistry,
} from '../common/release-trust-registry';
import { PrismaService } from '../prisma/prisma.service';
import { replayOrConflict } from './cohort-profiles-intent.helper';
import {
  COHORT_PROFILES_FEATURE,
  COHORT_PROFILES_MIGRATION,
  isUniqueViolation,
  requestDigest,
} from './cohort-profiles-schema';
import { writeControlAudit } from './control-plane-audit.helper';
import {
  RELEASE_PROVENANCE_VERIFIER,
  type ReleaseProvenanceVerifier,
} from './release-provenance.port';
import {
  releaseEnvironment,
  UNCONFIGURED_RELEASE_ENVIRONMENT,
} from './release-environment';
import {
  releaseErrorCode,
  releaseRefusal,
} from './release-verification-error.helper';
import type { CohortProfilesAdmitManifestDto } from './dto/cohort-profiles-release.dto';
import { MANIFEST_VIEW_SELECT } from './release-control-read.helper';

/**
 * Manifest admission (feature 08 FR-005, BP-RELEASE-AC-006). The verifier runs
 * against the pinned registry, the highest admitted sequence of this runtime
 * environment and an independent provenance verdict; admission inserts under
 * the unique (environment, sequence) compare-and-set with its transition and
 * audit fact in one transaction. Every refusal is audited by reason code only.
 */
@Injectable()
export class ReleaseManifestAdmissionService {
  constructor(
    @Inject(AuthoritySourceResolver)
    private readonly authority: Pick<
      AuthoritySourceResolver,
      'requireOperatorAtEffect'
    >,
    private readonly prisma: PrismaService,
    @Inject(RELEASE_TRUST_REGISTRY)
    private readonly registry: ReleaseTrustRegistry,
    @Inject(RELEASE_PROVENANCE_VERIFIER)
    private readonly provenance: ReleaseProvenanceVerifier,
  ) {}

  admit(
    actorId: string,
    dto: CohortProfilesAdmitManifestDto,
    now: Date = new Date(),
  ) {
    return requireAppliedSchema(
      COHORT_PROFILES_FEATURE,
      COHORT_PROFILES_MIGRATION,
      async () => {
        const digest = requestDigest('release.manifest.admit', { ...dto });
        const replay = replayOrConflict(
          await this.prisma.release_manifests.findUnique({
            where: { intent_id: dto.intent_id },
            select: MANIFEST_VIEW_SELECT,
          }),
          digest,
        );
        if (replay) return replay;
        const environment = releaseEnvironment();
        if (environment === UNCONFIGURED_RELEASE_ENVIRONMENT)
          return this.refuse(actorId, 'ENV_MISMATCH');
        const head = await this.prisma.release_manifests.findFirst({
          where: { environment },
          select: { sequence: true, manifest_digest: true },
          orderBy: { sequence: 'desc' },
        });
        const parsed = parseManifest(dto.manifest);
        const rollbackTarget = parsed?.controls.rollback_to_digest ?? null;
        if (rollbackTarget) {
          const target = await this.prisma.release_manifests.findFirst({
            where: { environment, manifest_digest: rollbackTarget },
            select: { id: true },
          });
          if (!target) return this.refuse(actorId, 'ROLLBACK_UNAUTHORIZED');
        }
        const provenanceVerified = parsed
          ? await this.provenance.verified(
              parsed.provenance.commit_sha,
              parsed.provenance.ci_run_ref,
            )
          : false;
        const result = verifyReleaseManifest(
          dto.manifest,
          dto.signatures,
          this.registry,
          {
            environment,
            now,
            predecessor: head
              ? { sequence: head.sequence, digest: head.manifest_digest }
              : null,
            provenanceVerified,
          },
        );
        if (!result.ok) return this.refuse(actorId, result.code);
        const m = result.manifest;
        try {
          return await this.prisma.$transaction(async (tx) => {
            await this.authority.requireOperatorAtEffect(
              tx,
              actorId,
              'release.manifest.admit',
            );
            const row = await tx.release_manifests.create({
              data: {
                environment,
                sequence: m.sequence,
                manifest_digest: result.digest,
                predecessor_digest: m.predecessor_digest,
                cohort_key: m.cohort_key,
                profile_key: m.profile.profile_key,
                profile_version: m.profile.version,
                not_before: new Date(m.not_before),
                not_after: new Date(m.not_after),
                enabled_operations: m.enabled_operations,
                manifest_bytes: dto.manifest,
                state: 'ADMITTED',
                intent_id: dto.intent_id,
                request_digest: digest,
                admitted_by: actorId,
              },
              select: MANIFEST_VIEW_SELECT,
            });
            await tx.manifest_transitions.create({
              data: {
                manifest_id: row.id,
                from_state: null,
                to_state: 'ADMITTED',
                receipt_digest: result.digest,
                intent_id: `admit:${dto.intent_id}`,
                request_digest: digest,
                actor_id: actorId,
              },
              select: { id: true },
            });
            await writeControlAudit(tx, {
              action: 'release.manifest.admitted',
              resource_type: 'release_manifest',
              resource_id: row.id,
              outcome_code: 'ADMITTED',
              actor_id: actorId,
              details: { sequence: m.sequence },
            });
            return row;
          });
        } catch (error) {
          if (!isUniqueViolation(error)) throw error;
          const replayed = replayOrConflict(
            await this.prisma.release_manifests.findUnique({
              where: { intent_id: dto.intent_id },
              select: MANIFEST_VIEW_SELECT,
            }),
            digest,
          );
          if (replayed) return replayed;
          // Lost the (environment, sequence) compare-and-set to a concurrent admission.
          return this.refuse(actorId, 'SEQUENCE_REPLAY');
        }
      },
    );
  }

  private async refuse(
    actorId: string,
    code: ReleaseVerificationCode,
  ): Promise<never> {
    await writeControlAudit(this.prisma, {
      action: 'release.manifest.refused',
      resource_type: 'release_manifest',
      resource_id: null,
      outcome_code: releaseErrorCode(code),
      actor_id: actorId,
    });
    throw releaseRefusal(code);
  }
}
