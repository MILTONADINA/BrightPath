import { Inject, Injectable } from '@nestjs/common';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import { replayOrConflict } from './cohort-profiles-intent.helper';
import { isUniqueViolation, requestDigest } from './cohort-profiles-schema';
import {
  keysetArgs,
  keysetPage,
  keysetTake,
  requireOperator,
  requireReader,
} from './cohort-profile-lifecycle.helper';
import {
  COHORT_PROFILE_LIFECYCLE_AUTHORITY,
  type CohortProfileLifecycleAuthorityPort,
} from './cohort-profile-lifecycle.port';
import type {
  CohortProfilesCellDraftDto,
  CohortProfilesCellListQueryDto,
  CohortProfilesCellPublishDto,
} from './dto/cohort-profiles-cells.dto';
import { CELL_PUBLICATION_SELECT } from './profile-cell-publish.helper';
import { publishCellRequest } from './profile-cell-publish-request.helper';
import {
  createCellDraft,
  DRAFT_SELECT,
  draftView,
} from './profile-cell-draft.helper';
import {
  PROFILE_CELL_OPERATOR_AUTHORITY,
  type ProfileCellOperatorAuthority,
} from './cohort-profile-lifecycle.port';
import type { DutyRuleActor } from '../auth/duty-conflicts/duty-rules.types';
import type { Request } from 'express';
import { lockProfileKey, profileCellCheck } from './profile-cell-check.helper';

export const PROFILE_CELL_LIFECYCLE_MIGRATION =
  '20261230012800_08_profile_cell_lifecycle.sql';
const FEATURE = 'Profile cell lifecycle';
const FAMILY = 'release.profile_cells';

/**
 * Profile cell sets (FR-010): a named drafter proposes, a different named
 * approver publishes the next version; nothing is updated or deleted.
 */
@Injectable()
export class ProfileCellLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COHORT_PROFILE_LIFECYCLE_AUTHORITY)
    private readonly authority: CohortProfileLifecycleAuthorityPort,
    @Inject(PROFILE_CELL_OPERATOR_AUTHORITY)
    private readonly operator: ProfileCellOperatorAuthority,
  ) {}

  async draft(
    actor: DutyRuleActor,
    dto: CohortProfilesCellDraftDto,
    request?: Request,
  ) {
    const actorId = actor.principalId;
    const check = this.check(actor, request, 'draft');
    await check();
    return this.applied(async () => {
      const digest = requestDigest('profile.cells.draft', {
        ...dto,
        actorId,
      });
      const find = () =>
        this.prisma.profile_cell_drafts.findUnique({
          where: { intent_id: dto.intent_id },
          select: DRAFT_SELECT,
        });
      const replay = replayOrConflict(await find(), digest);
      if (replay) return draftView(replay);
      try {
        return await this.prisma.$transaction(async (tx) => {
          await lockProfileKey(tx, dto.profile_key);
          await check(tx);
          return createCellDraft(tx, { dto, actorId, digest });
        });
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        const winner = replayOrConflict(await find(), digest);
        if (winner) return draftView(winner);
        throw error;
      }
    });
  }

  async publish(
    actor: DutyRuleActor,
    draftId: string,
    dto: CohortProfilesCellPublishDto,
    request?: Request,
  ) {
    const actorId = actor.principalId;
    const check = this.check(actor, request, 'publish');
    await check();
    return this.applied(() =>
      publishCellRequest(this.prisma, actorId, draftId, dto, check),
    );
  }

  async listDrafts(
    actor: DutyRuleActor,
    query: CohortProfilesCellListQueryDto,
  ) {
    await requireReader(this.authority, FAMILY, actor.principalId);
    await requireOperator(this.operator, actor, 'read');
    return this.applied(async () => {
      const rows = await this.prisma.profile_cell_drafts.findMany({
        where: { profile_key: query.profile_key },
        select: DRAFT_SELECT,
        ...keysetArgs(query),
        take: keysetTake(query),
      });
      return keysetPage(rows.map(draftView), query);
    });
  }

  async listPublications(
    actor: DutyRuleActor,
    query: CohortProfilesCellListQueryDto,
  ) {
    await requireReader(this.authority, FAMILY, actor.principalId);
    await requireOperator(this.operator, actor, 'read');
    return this.applied(async () =>
      keysetPage(
        await this.prisma.profile_cell_publications.findMany({
          where: { profile_key: query.profile_key },
          select: CELL_PUBLICATION_SELECT,
          ...keysetArgs(query),
          take: keysetTake(query),
        }),
        query,
      ),
    );
  }

  private check(
    actor: DutyRuleActor,
    request: Request | undefined,
    action: 'draft' | 'publish',
  ) {
    return profileCellCheck(
      this.authority,
      this.operator,
      actor,
      request,
      action,
    );
  }

  private applied<T>(run: () => Promise<T>): Promise<T> {
    return requireAppliedSchema(FEATURE, PROFILE_CELL_LIFECYCLE_MIGRATION, run);
  }
}
