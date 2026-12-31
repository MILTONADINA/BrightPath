import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { Inject, Injectable } from '@nestjs/common';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import { replayOrConflict } from './cohort-profiles-intent.helper';
import {
  COHORT_PROFILES_FEATURE,
  isUniqueViolation,
  requestDigest,
} from './cohort-profiles-schema';
import { writeControlAudit } from './control-plane-audit.helper';
import type {
  OperatorDraftContent,
  OperatorDrafterSource,
} from './operator-draft.helper';

export const OPERATOR_DRAFTS_MIGRATION =
  '20261229203800_platform_operator_drafts.sql';

const DRAFT_SELECT = {
  id: true,
  kind: true,
  content_digest: true,
  request_digest: true,
  created_at: true,
} as const;

/**
 * Feature 30 FR-062 / FR-063: the append-only record of who drafted what a
 * platform approval takes. Idempotent by intent_id and audited in the same
 * transaction; an intent belongs to the person who used it, so a retry by
 * someone else records nothing and is refused.
 */
@Injectable()
export class OperatorDraftsService implements OperatorDrafterSource {
  constructor(
    @Inject(AuthoritySourceResolver)
    private readonly authority: Pick<
      AuthoritySourceResolver,
      'requireOperatorAtEffect'
    >,
    private readonly prisma: PrismaService,
  ) {}

  submit(actorId: string, draft: OperatorDraftContent, intentId: string) {
    return requireAppliedSchema(
      COHORT_PROFILES_FEATURE,
      OPERATOR_DRAFTS_MIGRATION,
      async () => {
        const digest = requestDigest(`operator.draft.${draft.kind}`, {
          drafted_by: actorId,
          content_digest: draft.digest,
        });
        const stored = () =>
          this.prisma.platform_operator_drafts.findUnique({
            where: { intent_id: intentId },
            select: DRAFT_SELECT,
          });
        const replay = replayOrConflict(await stored(), digest);
        if (replay) return view(replay);
        try {
          return view(
            await this.prisma.$transaction(async (tx) => {
              if (draft.kind === 'RELEASE_MANIFEST')
                await this.authority.requireOperatorAtEffect(
                  tx,
                  actorId,
                  'release.manifest.draft',
                );
              const row = await tx.platform_operator_drafts.create({
                data: {
                  kind: draft.kind,
                  content_digest: draft.digest,
                  content: draft.content,
                  drafted_by: actorId,
                  intent_id: intentId,
                  request_digest: digest,
                },
                select: DRAFT_SELECT,
              });
              await writeControlAudit(tx, {
                action: 'operator.draft.stored',
                resource_type: 'operator_draft',
                resource_id: row.id,
                outcome_code: 'STORED',
                actor_id: actorId,
                details: { kind: draft.kind },
              });
              return row;
            }),
          );
        } catch (error) {
          if (!isUniqueViolation(error)) throw error;
          const raced = replayOrConflict(await stored(), digest);
          if (raced) return view(raced);
          throw error;
        }
      },
    );
  }

  /**
   * The approver themself when they drafted this content, else its first
   * drafter. Nothing stored, or nothing readable, names nobody.
   */
  async drafterFor(
    approverId: string,
    draft: OperatorDraftContent,
  ): Promise<string | undefined> {
    const content = { kind: draft.kind, content_digest: draft.digest };
    try {
      const own = await this.prisma.platform_operator_drafts.findFirst({
        where: { ...content, drafted_by: approverId },
        select: { id: true },
      });
      if (own) return approverId;
      const other = await this.prisma.platform_operator_drafts.findFirst({
        where: content,
        orderBy: { created_at: 'asc' },
        select: { drafted_by: true },
      });
      return other?.drafted_by;
    } catch {
      return undefined;
    }
  }
}

function view(row: {
  id: string;
  kind: string;
  content_digest: string;
  created_at: Date;
}) {
  return {
    id: row.id,
    kind: row.kind,
    content_digest: row.content_digest,
    created_at: row.created_at,
  };
}
