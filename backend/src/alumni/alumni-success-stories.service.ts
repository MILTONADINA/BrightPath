import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { AlumniDmScope } from './alumni-dm-scope.service';
import {
  alumniDmAudit,
  leafWhere,
  replayOrCreate,
} from './alumni-dm-write.helper';
import { alumniLeafWhere } from './alumni-directory-mentorship.helper';
import type {
  AlumniStoryClaimDto,
  AlumniStoryDraftDto,
  AlumniStoryPublishDto,
  AlumniStorySubjectAuthorityDto,
  AlumniStoryWithdrawDto,
} from './dto/alumni-success-stories.dto';
import {
  publishStoryVersion,
  withdrawStoryPublications,
} from './alumni-success-stories.helper';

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
      () =>
        this.prisma.alumni_success_stories.findFirst({
          where: { ...leafWhere(scope), intent_id: dto.intent_id },
        }),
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
          await alumniDmAudit(
            tx,
            scope,
            'story.drafted',
            'alumni_success_story',
            story.id,
          );
          return story;
        }),
    );
  }

  async verifyClaim(
    scope: AlumniDmScope,
    id: string,
    dto: AlumniStoryClaimDto,
  ) {
    const story = await this.story(scope, id);
    return replayOrCreate(
      () =>
        this.prisma.alumni_story_claim_verifications.findFirst({
          where: { ...leafWhere(scope), intent_id: dto.intent_id },
        }),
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
          await alumniDmAudit(
            tx,
            scope,
            'story.claim.verified',
            'alumni_success_story',
            story.id,
          );
          return row;
        }),
    );
  }

  async recordSubjectAuthority(
    scope: AlumniDmScope,
    id: string,
    dto: AlumniStorySubjectAuthorityDto,
  ) {
    const story = await this.story(scope, id);
    return replayOrCreate(
      () =>
        this.prisma.alumni_story_subject_authorities.findFirst({
          where: { ...leafWhere(scope), intent_id: dto.intent_id },
        }),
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
          await alumniDmAudit(
            tx,
            scope,
            'story.subject_authority.recorded',
            'alumni_success_story',
            story.id,
          );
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
    return publishStoryVersion(this.prisma, scope, story, dto);
  }

  /** Withdraw or correct: closes every open publication; provenance rows stay. */
  async withdraw(
    scope: AlumniDmScope,
    id: string,
    dto: AlumniStoryWithdrawDto,
  ) {
    const story = await this.story(scope, id);
    const at = new Date();
    return withdrawStoryPublications(this.prisma, scope, story, at, dto);
  }

  private async story(scope: AlumniDmScope, id: string) {
    const story = await this.prisma.alumni_success_stories.findFirst({
      where: { ...leafWhere(scope), id },
    });
    if (!story) throw this.notFound();
    return story;
  }

  private notFound() {
    return new DomainException(
      ErrorCode.ALUMNI_STORY_NOT_FOUND,
      'Story not found.',
    );
  }
}
