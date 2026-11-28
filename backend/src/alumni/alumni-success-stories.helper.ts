import type { alumni_success_stories } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { evaluateStoryPublication } from '../common/graph-alumni-directory-mentorship-policy-helper';
import type { AlumniDmScope } from './alumni-dm-scope.service';
import { alumniDmAudit, leafWhere } from './alumni-dm-write.helper';
import type {
  AlumniStoryPublishDto,
  AlumniStoryWithdrawDto,
} from './dto/alumni-success-stories.dto';

type StoryRow = Pick<alumni_success_stories, 'id' | 'version' | 'state'>;

/**
 * Publication step of AlumniSuccessStoriesService.publish (after the replay
 * check and the scoped story read): claim verification of the current version
 * plus an unrevoked subject authority covering every requested field.
 */
export async function publishStoryVersion(
  prisma: PrismaService,
  scope: AlumniDmScope,
  story: StoryRow,
  dto: AlumniStoryPublishDto,
) {
  const [claim, authority] = await Promise.all([
    prisma.alumni_story_claim_verifications.findFirst({
      where: {
        ...leafWhere(scope),
        story_id: story.id,
        story_version: story.version,
      },
    }),
    prisma.alumni_story_subject_authorities.findFirst({
      where: { ...leafWhere(scope), story_id: story.id, revoked_at: null },
      orderBy: { recorded_at: 'desc' },
    }),
  ]);
  const at = new Date();
  const verdict = evaluateStoryPublication(
    {
      claimVerified: !!claim,
      subjectAuthority: !!authority,
      approvedFields: authority?.approved_fields ?? [],
      requestedFields: dto.fields,
      audience: dto.audience,
      expiresAt: new Date(dto.expires_at),
      withdrawn: story.state === 'WITHDRAWN',
    },
    at,
  );
  if (!verdict.ok) {
    throw new DomainException(
      ErrorCode.ALUMNI_STORY_PUBLICATION_DENIED,
      'Publication is not authorized.',
      {
        reason: verdict.reason,
      },
    );
  }
  return prisma.$transaction(async (tx) => {
    const pub = await tx.alumni_story_publications.create({
      data: {
        ...leafWhere(scope),
        story_id: story.id,
        audience: dto.audience,
        fields: dto.fields,
        media_object_refs: [],
        expires_at: new Date(dto.expires_at),
        published_by: scope.actorId,
        intent_id: dto.intent_id,
      },
    });
    await tx.alumni_success_stories.updateMany({
      where: { ...leafWhere(scope), id: story.id },
      data: { state: 'PUBLISHED', updated_at: at },
    });
    await alumniDmAudit(
      tx,
      scope,
      'story.published',
      'alumni_success_story',
      story.id,
      { audience: dto.audience },
    );
    return pub;
  });
}

/** Withdraw or correct step of AlumniSuccessStoriesService.withdraw: closes every open publication. */
export function withdrawStoryPublications(
  prisma: PrismaService,
  scope: AlumniDmScope,
  story: StoryRow,
  at: Date,
  dto: AlumniStoryWithdrawDto,
) {
  return prisma.$transaction(async (tx) => {
    const closed = await tx.alumni_story_publications.updateMany({
      where: { ...leafWhere(scope), story_id: story.id, withdrawn_at: null },
      data: {
        withdrawn_at: at,
        withdrawn_by: scope.actorId,
        withdrawal_kind: dto.kind,
      },
    });
    // A correction returns the story to DRAFT at a new version, so the old
    // claim verification no longer covers it and publication must re-verify.
    await tx.alumni_success_stories.updateMany({
      where: { ...leafWhere(scope), id: story.id },
      data:
        dto.kind === 'CORRECTED'
          ? { state: 'DRAFT', version: { increment: 1 }, updated_at: at }
          : { state: 'WITHDRAWN', updated_at: at },
    });
    await alumniDmAudit(
      tx,
      scope,
      'story.withdrawn',
      'alumni_success_story',
      story.id,
      {
        kind: dto.kind,
        publications_closed: closed.count,
      },
    );
    return { id: story.id, kind: dto.kind, publications_closed: closed.count };
  });
}
