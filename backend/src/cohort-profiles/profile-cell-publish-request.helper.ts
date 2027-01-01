/** FR-010: from a publish request to the version it writes, or the stored one. */
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { beforeMembershipEffect } from './cohort-membership-preflight.helper';
import {
  draftNotFound,
  effectiveFrom,
  transitionConflict,
  transitionNotPermitted,
} from './cohort-profile-lifecycle.helper';
import { replayOrConflict } from './cohort-profiles-intent.helper';
import { isUniqueViolation, requestDigest } from './cohort-profiles-schema';
import type { CohortProfilesCellPublishDto } from './dto/cohort-profiles-cells.dto';
import { lockProfileKey, newestCellDraft } from './profile-cell-check.helper';
import { DRAFT_SELECT } from './profile-cell-draft.helper';
import {
  CELL_PUBLICATION_SELECT,
  publishCellDraft,
} from './profile-cell-publish.helper';

/** The caller has already passed `check` once, outside a transaction. */
export async function publishCellRequest(
  prisma: PrismaService,
  actorId: string,
  draftId: string,
  dto: CohortProfilesCellPublishDto,
  check: (tx: Prisma.TransactionClient) => Promise<void>,
) {
  const digest = requestDigest('profile.cells.publish', {
    ...dto,
    draftId,
    actorId,
  });
  const find = () =>
    prisma.profile_cell_publications.findUnique({
      where: { intent_id: dto.intent_id },
      select: CELL_PUBLICATION_SELECT,
    });
  const replay = replayOrConflict(await find(), digest);
  if (replay) return replay;
  const publication = await beforeMembershipEffect(async () => {
    const draft = await prisma.profile_cell_drafts.findUnique({
      where: { id: draftId },
      select: DRAFT_SELECT,
    });
    if (!draft) throw draftNotFound();
    if (draft.drafted_by === actorId) {
      throw transitionNotPermitted('APPROVER_IS_DRAFTER');
    }
    return {
      draft,
      approverId: actorId,
      intentId: dto.intent_id,
      digest,
      effectiveFrom: effectiveFrom(dto.effective_from, new Date()),
    };
  });
  const { draft } = publication;
  try {
    return await prisma.$transaction(async (tx) => {
      await lockProfileKey(tx, draft.profile_key);
      await check(tx);
      await beforeMembershipEffect(async () => {
        if (!(await newestCellDraft(tx, draft)))
          throw transitionConflict('STALE_DRAFT');
      });
      return publishCellDraft(tx, publication);
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const winner = replayOrConflict(await find(), digest);
    if (winner) return winner;
    throw transitionConflict('ALREADY_PUBLISHED');
  }
}
