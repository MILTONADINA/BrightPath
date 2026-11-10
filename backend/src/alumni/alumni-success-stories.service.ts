import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { evaluateStoryPublication } from '../common/graph-alumni-directory-mentorship-policy-helper';
import type { AlumniDmScope } from './alumni-dm-scope.service';
import { alumniDmAudit, leafWhere, replayOrCreate } from './alumni-dm-write.helper';
import { alumniLeafWhere } from './alumni-directory-mentorship.helper';
import type {
  AlumniStoryClaimDto,
  AlumniStoryDraftDto,
  AlumniStoryPublishDto,
  AlumniStorySubjectAuthorityDto,
  AlumniStoryWithdrawDto,
} from './dto/alumni-success-stories.dto';

/**
 * FR-008 / US-45.6. Publication needs the alumni.story.publish capability plus
 * a claim verification of the current story version and an unrevoked subject
 * authority covering every requested field. Mentorship consent is never read.
 * Withdrawal/correction stops new disclosure and keeps provenance rows.
 */
@Injectable()
export class AlumniSuccessStoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async draft(scope: AlumniDmScope, dto: AlumniStoryDraftDto) {
    const subject = await this.prisma.alumni.findFirst({
      where: { ...alumniLeafWhere(scope), id: dto.subject_alumni_id },
      select: { id: true },
    });
    if (!subject) throw this.notFound();
    return replayOrCreate(
      () => this.prisma.alumni_success_stories.findFirst({ where: { ...leafWhere(scope), intent_id: dto.intent_id } }),
      () =>
        this.prisma.$transaction(async (tx) => {
          const story = await tx.alumni_success_stories.create({
            data: {
              ...leafWhere(scope),
              subject_alumni_id: subject.id,
              headline: dto.headline,
              body: dto.body,
              created_by: scope.actorId,
              intent_id: dto.intent_id,
            },
          });
          await alumniDmAudit(tx, scope, 'story.drafted', 'alumni_success_story', story.id);
          return story;
        }),
    );
  }

  async verifyClaim(scope: AlumniDmScope, id: string, dto: AlumniStoryClaimDto) {
    const story = await this.story(scope, id);
    return replayOrCreate(
      () => this.prisma.alumni_story_claim_verifications.findFirst({ where: { ...leafWhere(scope), intent_id: dto.intent_id } }),
      () =>
        this.prisma.$transaction(async (tx) => {
          const row = await tx.alumni_story_claim_verifications.create({
            data: {
              ...leafWhere(scope),
              story_id: story.id,
              verifier_id: scope.actorId,
              evidence_ref: dto.evidence_ref,
              story_version: story.version,
              intent_id: dto.intent_id,
            },
          });
          await alumniDmAudit(tx, scope, 'story.claim.verified', 'alumni_success_story', story.id);
          return row;
        }),
    );
  }

  async recordSubjectAuthority(scope: AlumniDmScope, id: string, dto: AlumniStorySubjectAuthorityDto) {
    const story = await this.story(scope, id);
    return replayOrCreate(
      () => this.prisma.alumni_story_subject_authorities.findFirst({ where: { ...leafWhere(scope), intent_id: dto.intent_id } }),
      () =>
        this.prisma.$transaction(async (tx) => {
          const row = await tx.alumni_story_subject_authorities.create({
            data: {
              ...leafWhere(scope),
              story_id: story.id,
              basis: dto.basis,
              receipt_ref: dto.receipt_ref,
              approved_fields: dto.approved_fields,
              recorded_by: scope.actorId,
              intent_id: dto.intent_id,
            },
          });
          await alumniDmAudit(tx, scope, 'story.subject_authority.recorded', 'alumni_success_story', story.id);
          return row;
        }),
    );
  }

  async publish(scope: AlumniDmScope, id: string, dto: AlumniStoryPublishDto) {
    const prior = await this.prisma.alumni_story_publications.findFirst({
      where: { ...leafWhere(scope), intent_id: dto.intent_id },
    });
    if (prior) return prior;
    const story = await this.story(scope, id);
    const [claim, authority] = await Promise.all([
      this.prisma.alumni_story_claim_verifications.findFirst({
        where: { ...leafWhere(scope), story_id: story.id, story_version: story.version },
      }),
      this.prisma.alumni_story_subject_authorities.findFirst({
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
      throw new DomainException(ErrorCode.ALUMNI_STORY_PUBLICATION_DENIED, 'Publication is not authorized.', {
        reason: verdict.reason,
      });
    }
    return this.prisma.$transaction(async (tx) => {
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
      await alumniDmAudit(tx, scope, 'story.published', 'alumni_success_story', story.id, { audience: dto.audience });
      return pub;
    });
  }

  /** Withdraw or correct: closes every open publication; provenance rows stay. */
  async withdraw(scope: AlumniDmScope, id: string, dto: AlumniStoryWithdrawDto) {
    const story = await this.story(scope, id);
    const at = new Date();
    return this.prisma.$transaction(async (tx) => {
      const closed = await tx.alumni_story_publications.updateMany({
        where: { ...leafWhere(scope), story_id: story.id, withdrawn_at: null },
        data: { withdrawn_at: at, withdrawn_by: scope.actorId, withdrawal_kind: dto.kind },
      });
      // A correction returns the story to DRAFT at a new version, so the old
      // claim verification no longer covers it and publication must re-verify.
      await tx.alumni_success_stories.updateMany({
        where: { ...leafWhere(scope), id: story.id },
        data: dto.kind === 'CORRECTED'
          ? { state: 'DRAFT', version: { increment: 1 }, updated_at: at }
          : { state: 'WITHDRAWN', updated_at: at },
      });
      await alumniDmAudit(tx, scope, 'story.withdrawn', 'alumni_success_story', story.id, {
        kind: dto.kind,
        publications_closed: closed.count,
      });
      return { id: story.id, kind: dto.kind, publications_closed: closed.count };
    });
  }

  private async story(scope: AlumniDmScope, id: string) {
    const story = await this.prisma.alumni_success_stories.findFirst({ where: { ...leafWhere(scope), id } });
    if (!story) throw this.notFound();
    return story;
  }

  private notFound() {
    return new DomainException(ErrorCode.ALUMNI_STORY_NOT_FOUND, 'Story not found.');
  }
}
