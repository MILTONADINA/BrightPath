import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { Inject, Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { verifyQuorum } from '../common/release-manifest-verifier';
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
import { releaseEnvironment } from './release-environment';
import {
  transitionAction,
  transitionPayload,
} from './release-transition.helper';
import {
  releaseErrorCode,
  releaseRefusal,
} from './release-verification-error.helper';
import type { CohortProfilesTransitionDto } from './dto/cohort-profiles-release.dto';
const TRANSITION_SELECT = {
  id: true,
  manifest_id: true,
  from_state: true,
  to_state: true,
  request_digest: true,
  created_at: true,
} as const;
/**
 * Manifest transitions (feature 08 FR-005; Failure Modes: compare-and-set on
 * state, lost response replays the committed transition). The role quorum of
 * the edge signs the exact transition payload against the pinned registry; a
 * role label or rank never authorizes a transition.
 */
@Injectable()
export class ReleaseManifestTransitionService {
  constructor(
    @Inject(AuthoritySourceResolver)
    private readonly authority: Pick<
      AuthoritySourceResolver,
      'requireOperatorAtEffect'
    >,
    private readonly prisma: PrismaService,
    @Inject(RELEASE_TRUST_REGISTRY)
    private readonly registry: ReleaseTrustRegistry,
  ) {}
  transition(
    actorId: string,
    manifestId: string,
    dto: CohortProfilesTransitionDto,
    now: Date = new Date(),
  ) {
    return requireAppliedSchema(
      COHORT_PROFILES_FEATURE,
      COHORT_PROFILES_MIGRATION,
      async () => {
        const digest = requestDigest('release.manifest.transition', {
          ...dto,
          manifestId,
        });
        const replay = replayOrConflict(
          await this.prisma.manifest_transitions.findUnique({
            where: { intent_id: dto.intent_id },
            select: TRANSITION_SELECT,
          }),
          digest,
        );
        if (replay) return replay;
        const manifest = await this.prisma.release_manifests.findFirst({
          where: { id: manifestId, environment: releaseEnvironment() },
          select: {
            id: true,
            state: true,
            manifest_digest: true,
            cohort_key: true,
            environment: true,
          },
        });
        if (!manifest) {
          throw new DomainException(
            ErrorCode.RELEASE_MANIFEST_NOT_FOUND,
            'Manifest not found.',
          );
        }
        if (manifest.state !== dto.expected_state) throw this.conflict();
        const action = transitionAction(dto.expected_state, dto.target_state);
        if (!action) {
          throw new DomainException(
            ErrorCode.RELEASE_TRANSITION_NOT_PERMITTED,
            'This transition is not permitted.',
          );
        }
        const payload = transitionPayload(
          manifest.manifest_digest,
          dto.expected_state,
          dto.target_state,
          dto.intent_id,
        );
        const refusal = verifyQuorum(
          payload,
          dto.signatures,
          this.registry,
          action,
          now,
        );
        if (refusal) {
          await writeControlAudit(this.prisma, {
            action: 'release.manifest.transition_refused',
            resource_type: 'release_manifest',
            resource_id: manifest.id,
            outcome_code: releaseErrorCode(refusal),
            actor_id: actorId,
          });
          throw releaseRefusal(refusal);
        }
        const receipt = createHash('sha256')
          .update(
            `${payload}\n${dto.signatures.map((s) => s.signature).join(',')}`,
            'utf8',
          )
          .digest('hex');
        try {
          return await this.prisma.$transaction(async (tx) => {
            await this.authority.requireOperatorAtEffect(
              tx,
              actorId,
              'release.manifest.transition',
            );
            const moved = await tx.release_manifests.updateMany({
              where: { id: manifest.id, state: dto.expected_state },
              data: { state: dto.target_state, state_changed_at: now },
            });
            if (moved.count !== 1) throw this.conflict();
            if (dto.target_state === 'ACTIVE') {
              await tx.release_manifests.updateMany({
                where: {
                  environment: manifest.environment,
                  cohort_key: manifest.cohort_key,
                  state: 'ACTIVE',
                  id: { not: manifest.id },
                },
                data: { state: 'SUPERSEDED', state_changed_at: now },
              });
            }
            const row = await tx.manifest_transitions.create({
              data: {
                manifest_id: manifest.id,
                from_state: dto.expected_state,
                to_state: dto.target_state,
                receipt_digest: receipt,
                intent_id: dto.intent_id,
                request_digest: digest,
                actor_id: actorId,
              },
              select: TRANSITION_SELECT,
            });
            await writeControlAudit(tx, {
              action: 'release.manifest.transitioned',
              resource_type: 'release_manifest',
              resource_id: manifest.id,
              outcome_code: dto.target_state,
              actor_id: actorId,
              details: { from_state: dto.expected_state },
            });
            return row;
          });
        } catch (error) {
          if (!isUniqueViolation(error)) throw error;
          const replayed = replayOrConflict(
            await this.prisma.manifest_transitions.findUnique({
              where: { intent_id: dto.intent_id },
              select: TRANSITION_SELECT,
            }),
            digest,
          );
          if (replayed) return replayed;
          throw this.conflict();
        }
      },
    );
  }

  private conflict(): DomainException {
    return new DomainException(
      ErrorCode.RELEASE_TRANSITION_CONFLICT,
      'The manifest state changed; re-read and decide again.',
    );
  }
}
