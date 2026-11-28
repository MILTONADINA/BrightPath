import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import {
  assertDurableProcessCapability,
  DURABLE_PROCESS_RELEASE_COMMS_CAPABILITIES as CAP,
} from '../common/capabilities/durable-process-release-comms.capabilities';
import {
  RELEASE_ACTIVATION_INITIAL_STATE,
  isReleaseActivationState,
  type ReleaseActivationState,
} from './release-activation-states';
import {
  RELEASE_AUTHORITY_VERIFIER,
  RELEASE_READINESS_EVALUATOR,
  RELEASE_REVALIDATION_EVALUATOR,
  type ReleaseAuthorityVerifier,
  type ReleaseReadinessEvaluator,
  type ReleaseRevalidationEvaluator,
} from './release-activation-ports';
import {
  assertAllowedEdge,
  assertEnableGates,
  assertNoOtherServingVersion,
  assertNoUnauthorizedRollback,
  assertVerifiedAuthority,
  RECORDED_RELEASE_FAILURE_CODES,
} from './release-activation-checks.helper';
import {
  commitReleaseTransition,
  recordReleaseTransitionFailure,
} from './release-activation-commit.helper';
import { readReleaseActivationProfile } from './release-activation-profile.helper';
import {
  replayCommittedReleaseIntent,
  toReceiptDto,
} from './release-activation-response.helper';
import type {
  DurableProcessActivationTransitionDto,
  DurableProcessActivationTransitionResponseDto,
  DurableProcessReleaseProfileDto,
} from './dto/release-activation.dto';

export interface ReleaseActor {
  id: string;
  roles: readonly string[];
}

/** BP-RELEASE-ACTIVATION-001: audited per-profile activation state machine. */
@Injectable()
export class ReleaseActivationService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(RELEASE_AUTHORITY_VERIFIER)
    private readonly verifier: ReleaseAuthorityVerifier,
    @Inject(RELEASE_READINESS_EVALUATOR)
    private readonly readiness: ReleaseReadinessEvaluator,
    @Inject(RELEASE_REVALIDATION_EVALUATOR)
    private readonly revalidation: ReleaseRevalidationEvaluator,
  ) {}

  async transition(
    profileId: string,
    dto: DurableProcessActivationTransitionDto,
    actor: ReleaseActor,
  ): Promise<DurableProcessActivationTransitionResponseDto> {
    assertDurableProcessCapability(
      CAP.RELEASE_ACTIVATION_TRANSITION,
      actor.roles,
    );
    const replay = await replayCommittedReleaseIntent(
      this.prisma,
      profileId,
      dto,
    );
    if (replay) return replay;

    const current = await this.prisma.release_activations.findUnique({
      where: {
        profile_id_manifest_digest: {
          profile_id: profileId,
          manifest_digest: dto.manifest_digest,
        },
      },
    });
    const from: ReleaseActivationState =
      current && isReleaseActivationState(current.state)
        ? current.state
        : RELEASE_ACTIVATION_INITIAL_STATE;
    try {
      assertAllowedEdge(from, dto.to_state);
      const authority = assertVerifiedAuthority(
        await this.verifier.verify({
          profileId,
          manifestDigest: dto.manifest_digest,
          fromState: from,
          toState: dto.to_state,
          receiptRef: dto.receipt_ref,
          actorId: actor.id,
        }),
        dto.to_state,
        new Date(),
      );
      if (dto.to_state === 'STAGED') {
        await assertNoUnauthorizedRollback(
          this.prisma,
          profileId,
          dto.manifest_digest,
          authority,
        );
      }
      if (dto.to_state === 'ENABLED') {
        await assertNoOtherServingVersion(
          this.prisma,
          profileId,
          dto.manifest_digest,
        );
        await assertEnableGates(
          this.readiness,
          this.revalidation,
          profileId,
          dto.manifest_digest,
          from,
        );
      }
      const receipt = await commitReleaseTransition(this.prisma, {
        profileId,
        manifestDigest: dto.manifest_digest,
        manifestSequence:
          current?.manifest_sequence ?? authority.manifestSequence,
        fromState: from,
        toState: dto.to_state,
        receiptRef: dto.receipt_ref,
        intentId: dto.intent_id,
        actorId: actor.id,
        signers: authority.signers,
        current: current
          ? { id: current.id, row_version: current.row_version }
          : null,
      });
      return {
        profile_id: profileId,
        manifest_digest: dto.manifest_digest,
        state: dto.to_state,
        receipt: toReceiptDto(receipt),
        replayed: false,
      };
    } catch (error) {
      if (
        error instanceof DomainException &&
        RECORDED_RELEASE_FAILURE_CODES.has(error.code)
      ) {
        await recordReleaseTransitionFailure(this.prisma, {
          profileId,
          manifestDigest: dto.manifest_digest,
          committedState: from,
          requestedState: dto.to_state,
          receiptRef: dto.receipt_ref,
          intentId: dto.intent_id,
          actorId: actor.id,
          failureCode: error.code,
        });
      }
      throw error;
    }
  }

  async getProfile(
    profileId: string,
    actor: ReleaseActor,
  ): Promise<DurableProcessReleaseProfileDto> {
    assertDurableProcessCapability(CAP.RELEASE_ACTIVATION_READ, actor.roles);
    return readReleaseActivationProfile(this.prisma, this.verifier, profileId);
  }
}
