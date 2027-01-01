import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { InstitutionRulesDraftOutcomeDto } from './dto/institution-rules-drafts.dto';
import type { ActingContext } from './institution-rules-draft-act.helper';
import {
  VERSION_TABLES,
  type DraftFamily,
  type VersionTable,
} from './institution-rules-drafts.families';
import { versionConflict } from './institution-rules-scope.helper';

/** The two reads a decision needs of the table a draft publishes into. */
export type DraftVersions = Pick<VersionTable, 'findPublished' | 'findLatest'>;

const scopeOf = (ctx: ActingContext) => ({
  tenant_id: ctx.tenantId,
  organization_id: ctx.organizationId,
});

function conflict(message: string): never {
  throw new DomainException(
    ErrorCode.INSTITUTION_RULE_VERSION_CONFLICT,
    message,
  );
}

/** One undecided draft of this school, read under the school's lock. */
export async function decidableDraft(
  tx: Prisma.TransactionClient,
  ctx: ActingContext,
  family: string,
  draftId: string,
  versions: DraftVersions = VERSION_TABLES[family as DraftFamily],
) {
  const scope = scopeOf(ctx);
  const draft = await tx.tvet_rule_drafts.findFirst({
    where: { ...scope, id: draftId, family },
  });
  if (!draft) throw new NotFoundException('Not found');
  const ended = await tx.tvet_rule_draft_endings.findFirst({
    where: { ...scope, draft_id: draftId },
  });
  if (ended) conflict('This draft has ended');
  if (await versions.findPublished(tx, scope, draftId))
    conflict('This draft is already published');
  const newer = await tx.tvet_rule_drafts.findFirst({
    where: {
      ...scope,
      family,
      subject_id: draft.subject_id,
      seq: { gt: draft.seq },
    },
    select: { id: true },
  });
  const latest = await versions.findLatest(tx, scope, draft.subject_id);
  return {
    draft,
    latestId: latest?.id ?? null,
    assertReviewed(digest: string): void {
      if (digest !== draft.draft_digest)
        conflict('This is not the draft that was reviewed');
    },
    assertCurrent(): void {
      const current = latest?.version_no ?? 0;
      if (newer || current !== draft.base_version_no) versionConflict(current);
    },
  };
}

/** What a repeated publication or ending answers, read from the stored rows. */
export async function storedOutcome(
  tx: Prisma.TransactionClient,
  ctx: ActingContext,
  family: string,
  draftId: string,
  versions: DraftVersions = VERSION_TABLES[family as DraftFamily],
): Promise<InstitutionRulesDraftOutcomeDto> {
  const scope = scopeOf(ctx);
  const answer = {
    draft_id: draftId,
    organization_id: ctx.organizationId,
    acted_by: ctx.userId,
    replayed: true,
  };
  const version = await versions.findPublished(tx, scope, draftId);
  if (version)
    return {
      ...answer,
      outcome: 'published',
      version_id: version.id,
      version_no: version.version_no,
    };
  const ending = await tx.tvet_rule_draft_endings.findFirst({
    where: { ...scope, draft_id: draftId },
  });
  if (!ending) throw new NotFoundException('Not found');
  return {
    ...answer,
    outcome: ending.outcome as 'rejected' | 'withdrawn',
    version_id: null,
    version_no: null,
  };
}
