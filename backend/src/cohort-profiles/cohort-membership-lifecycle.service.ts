import { Inject, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  latestMembershipVersion,
  MEMBERSHIP_DRAFT_SELECT,
  MEMBERSHIP_VERSION_SELECT,
  publishMembershipDraft,
} from './cohort-membership-publish.helper';
import {
  intentConflict,
  replayOrConflict,
} from './cohort-profiles-intent.helper';
import {
  isForeignKeyViolation,
  isUniqueViolation,
  requestDigest,
} from './cohort-profiles-schema';
import {
  keysetArgs,
  keysetPage,
  keysetTake,
  requireApprover,
  requireDrafter,
  requireReader,
  tenantNotFound,
} from './cohort-profile-lifecycle.helper';
import {
  COHORT_PROFILE_LIFECYCLE_AUTHORITY,
  type CohortProfileLifecycleAuthorityPort,
} from './cohort-profile-lifecycle.port';
import {
  COHORT_MEMBERSHIP_DRAFT_DUTY,
  COHORT_MEMBERSHIP_PUBLISH_DUTY,
} from './cohort-membership-duties';
import { COHORT_PROFILE_STEP_UP } from './cohort-profiles-capability.port';
import type { ElevatedCapability } from '../tenancy-lifecycle/session-elevation-step-up.adapter';
import { writeControlAudit } from './control-plane-audit.helper';
import type {
  CohortProfilesMembershipDraftDto,
  CohortProfilesMembershipListQueryDto,
  CohortProfilesMembershipPublishDto,
} from './dto/cohort-profiles-membership.dto';

export const COHORT_MEMBERSHIP_LIFECYCLE_MIGRATION =
  '20261230012900_08_cohort_membership_lifecycle.sql';
const FEATURE = 'Cohort membership lifecycle';
const FAMILY = 'release.cohort_membership';

/** The session step-up, asked for one of the two membership duties. */
export interface DutyStepUp {
  hasFreshElevation(
    actorUserId: string,
    capability: ElevatedCapability,
    request?: Request,
  ): Promise<boolean>;
}

/**
 * Cohort membership (FR-011): a named drafter proposes, a different named
 * approver publishes with a verified receipt; nothing is updated or deleted.
 * Control-plane data: the tenant is the subject of the record, not its scope.
 */
@Injectable()
export class CohortMembershipLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COHORT_PROFILE_LIFECYCLE_AUTHORITY)
    private readonly authority: CohortProfileLifecycleAuthorityPort,
    @Inject(COHORT_PROFILE_STEP_UP)
    private readonly stepUp: DutyStepUp,
  ) {}

  /** A write also needs a fresh step-up of the acting session. */
  private async requireStepUp(
    actorId: string,
    duty: ElevatedCapability,
    request: Request | undefined,
  ): Promise<void> {
    if (await this.stepUp.hasFreshElevation(actorId, duty, request)) return;
    throw new DomainException(
      ErrorCode.LIFECYCLE_STEP_UP_REQUIRED,
      'Confirm your identity again to do this.',
    );
  }

  async draft(
    actorId: string,
    dto: CohortProfilesMembershipDraftDto,
    request?: Request,
  ) {
    await requireDrafter(this.authority, FAMILY, actorId);
    await this.requireStepUp(actorId, COHORT_MEMBERSHIP_DRAFT_DUTY, request);
    return this.applied(async () => {
      const digest = requestDigest('cohort.membership.draft', {
        ...dto,
        actorId,
      });
      const find = () =>
        this.prisma.cohort_membership_drafts.findFirst({
          where: { tenant_id: dto.tenant_id, intent_id: dto.intent_id },
          select: MEMBERSHIP_DRAFT_SELECT,
        });
      const replay = replayOrConflict(await find(), digest);
      if (replay) return replay;
      try {
        return await this.prisma.$transaction(async (tx) => {
          const row = await tx.cohort_membership_drafts.create({
            data: {
              tenant_id: dto.tenant_id,
              cohort_key: dto.cohort_key,
              status: dto.status,
              base_version: await latestMembershipVersion(
                tx,
                dto.tenant_id,
                dto.cohort_key,
              ),
              reason: dto.reason,
              intent_id: dto.intent_id,
              request_digest: digest,
              drafted_by: actorId,
            },
            select: MEMBERSHIP_DRAFT_SELECT,
          });
          await writeControlAudit(tx, {
            action: 'cohort.membership.drafted',
            resource_type: 'cohort_membership_draft',
            resource_id: row.id,
            outcome_code: 'DRAFTED',
            actor_id: actorId,
            details: { status: dto.status },
          });
          return row;
        });
      } catch (error) {
        // The only foreign key of a draft is its tenant.
        if (isForeignKeyViolation(error)) throw tenantNotFound();
        if (!isUniqueViolation(error)) throw error;
        const winner = replayOrConflict(await find(), digest);
        if (winner) return winner;
        // The intent id is taken by another tenant's request.
        throw intentConflict();
      }
    });
  }

  async publish(
    actorId: string,
    draftId: string,
    dto: CohortProfilesMembershipPublishDto,
    request?: Request,
  ) {
    await requireApprover(this.authority, FAMILY, actorId);
    await this.requireStepUp(actorId, COHORT_MEMBERSHIP_PUBLISH_DUTY, request);
    return this.applied(() =>
      publishMembershipDraft(
        this.prisma,
        this.authority,
        actorId,
        draftId,
        dto,
      ),
    );
  }

  async listDrafts(
    actorId: string,
    query: CohortProfilesMembershipListQueryDto,
  ) {
    await requireReader(this.authority, FAMILY, actorId);
    return this.applied(async () =>
      keysetPage(
        await this.prisma.cohort_membership_drafts.findMany({
          where: { tenant_id: query.tenant_id, cohort_key: query.cohort_key },
          select: MEMBERSHIP_DRAFT_SELECT,
          ...keysetArgs(query),
          take: keysetTake(query),
        }),
        query,
      ),
    );
  }

  async listVersions(
    actorId: string,
    query: CohortProfilesMembershipListQueryDto,
  ) {
    await requireReader(this.authority, FAMILY, actorId);
    return this.applied(async () =>
      keysetPage(
        await this.prisma.cohort_membership_versions.findMany({
          where: { tenant_id: query.tenant_id, cohort_key: query.cohort_key },
          select: MEMBERSHIP_VERSION_SELECT,
          ...keysetArgs(query),
          take: keysetTake(query),
        }),
        query,
      ),
    );
  }

  private applied<T>(run: () => Promise<T>): Promise<T> {
    return requireAppliedSchema(
      FEATURE,
      COHORT_MEMBERSHIP_LIFECYCLE_MIGRATION,
      run,
    );
  }
}
