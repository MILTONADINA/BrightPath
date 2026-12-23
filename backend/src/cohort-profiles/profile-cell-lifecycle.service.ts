import { Inject, Injectable } from '@nestjs/common';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import { replayOrConflict } from './cohort-profiles-intent.helper';
import { isUniqueViolation, requestDigest } from './cohort-profiles-schema';
import {
  draftNotFound,
  effectiveFrom,
  keysetArgs,
  keysetPage,
  keysetTake,
  requireApprover,
  requireDrafter,
  requireReader,
  transitionConflict,
  transitionNotPermitted,
} from './cohort-profile-lifecycle.helper';
import {
  COHORT_PROFILE_LIFECYCLE_AUTHORITY,
  type CohortProfileLifecycleAuthorityPort,
} from './cohort-profile-lifecycle.port';
import { writeControlAudit } from './control-plane-audit.helper';
import type {
  CohortProfilesCellDraftDto,
  CohortProfilesCellListQueryDto,
  CohortProfilesCellPublishDto,
} from './dto/cohort-profiles-cells.dto';
import {
  CELL_PUBLICATION_SELECT,
  latestPublishedVersion,
  publishCellDraft,
} from './profile-cell-publish.helper';

export const PROFILE_CELL_LIFECYCLE_MIGRATION =
  '20261222235500_08_profile_cell_lifecycle.sql';
const FEATURE = 'Profile cell lifecycle';
const FAMILY = 'release.profile_cells';

const DRAFT_SELECT = {
  id: true,
  profile_key: true,
  base_version: true,
  cells: true,
  reason: true,
  drafted_by: true,
  request_digest: true,
  created_at: true,
} as const;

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
  ) {}

  async draft(actorId: string, dto: CohortProfilesCellDraftDto) {
    await requireDrafter(this.authority, FAMILY, actorId);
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
      if (replay) return replay;
      try {
        return await this.prisma.$transaction(async (tx) => {
          const row = await tx.profile_cell_drafts.create({
            data: {
              profile_key: dto.profile_key,
              base_version: await latestPublishedVersion(tx, dto.profile_key),
              cells: dto.cells.map((cell) => ({ ...cell })),
              reason: dto.reason,
              intent_id: dto.intent_id,
              request_digest: digest,
              drafted_by: actorId,
            },
            select: DRAFT_SELECT,
          });
          await writeControlAudit(tx, {
            action: 'profile.cells.drafted',
            resource_type: 'profile_cell_draft',
            resource_id: row.id,
            outcome_code: 'DRAFTED',
            actor_id: actorId,
            details: { cell_count: dto.cells.length },
          });
          return row;
        });
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        const winner = replayOrConflict(await find(), digest);
        if (winner) return winner;
        throw error;
      }
    });
  }

  async publish(
    actorId: string,
    draftId: string,
    dto: CohortProfilesCellPublishDto,
  ) {
    await requireApprover(this.authority, FAMILY, actorId);
    return this.applied(async () => {
      const digest = requestDigest('profile.cells.publish', {
        ...dto,
        draftId,
        actorId,
      });
      const find = () =>
        this.prisma.profile_cell_publications.findUnique({
          where: { intent_id: dto.intent_id },
          select: CELL_PUBLICATION_SELECT,
        });
      const replay = replayOrConflict(await find(), digest);
      if (replay) return replay;
      const draft = await this.prisma.profile_cell_drafts.findUnique({
        where: { id: draftId },
        select: DRAFT_SELECT,
      });
      if (!draft) throw draftNotFound();
      if (draft.drafted_by === actorId) {
        throw transitionNotPermitted('APPROVER_IS_DRAFTER');
      }
      const request = {
        draft,
        approverId: actorId,
        intentId: dto.intent_id,
        digest,
        effectiveFrom: effectiveFrom(dto.effective_from, new Date()),
      };
      try {
        return await this.prisma.$transaction((tx) =>
          publishCellDraft(tx, request),
        );
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        const winner = replayOrConflict(await find(), digest);
        if (winner) return winner;
        throw transitionConflict('ALREADY_PUBLISHED');
      }
    });
  }

  async listDrafts(actorId: string, query: CohortProfilesCellListQueryDto) {
    await requireReader(this.authority, FAMILY, actorId);
    return this.applied(async () =>
      keysetPage(
        await this.prisma.profile_cell_drafts.findMany({
          where: { profile_key: query.profile_key },
          select: DRAFT_SELECT,
          ...keysetArgs(query),
          take: keysetTake(query),
        }),
        query,
      ),
    );
  }

  async listPublications(
    actorId: string,
    query: CohortProfilesCellListQueryDto,
  ) {
    await requireReader(this.authority, FAMILY, actorId);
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

  private applied<T>(run: () => Promise<T>): Promise<T> {
    return requireAppliedSchema(FEATURE, PROFILE_CELL_LIFECYCLE_MIGRATION, run);
  }
}
