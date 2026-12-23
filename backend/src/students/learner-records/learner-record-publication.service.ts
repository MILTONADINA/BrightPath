import { Inject, Injectable } from '@nestjs/common';
import {
  isUniqueViolation,
  writeActivityAudit,
} from '../../activities/activities-leaf.helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  LEARNER_RECORD_AUTHORITY,
  type LearnerRecordAuthorityPort,
} from './learner-record-authority.port';
import { publicationView } from './learner-record.view';
import {
  replayOrConflict,
  requestDigest,
} from './learner-record-replay.helper';
import { LearnerRecordRefusal } from './learner-record.refusal';
import type {
  LearnerRecordFamily,
  LearnerRecordScope,
} from './learner-record.types';

/** Feature 03 FR-013: a second, school-named person puts a version in force. */
@Injectable()
export class LearnerRecordPublicationService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(LEARNER_RECORD_AUTHORITY)
    private readonly authority: LearnerRecordAuthorityPort,
  ) {}

  async publish(
    tenantId: string,
    actorUserId: string,
    family: LearnerRecordFamily,
    versionId: string,
    input: { intent_id: string },
  ) {
    // The school is the version's own, never a value the caller supplies.
    const version = await this.prisma.learner_record_versions.findFirst({
      where: { id: versionId, tenant_id: tenantId, family },
      include: { publication: true },
    });
    // The drafter is told about the second person even when also unnamed.
    if (version?.drafted_by === actorUserId) {
      throw new LearnerRecordRefusal('LEARNER_RECORD.PUBLISH.SELF');
    }
    // An unknown version answers like an unnamed caller: no existence leak.
    const named =
      version &&
      (await this.authority.isNamedApprover(
        version.organization_id,
        family,
        actorUserId,
      ));
    if (!version || !named) {
      throw new LearnerRecordRefusal('LEARNER_RECORD.APPROVER.NOT_NAMED');
    }

    const scope = { tenantId, organizationId: version.organization_id };
    const digest = requestDigest({ versionId, actorUserId });
    const replay = () => this.replayPublication(scope, input.intent_id, digest);
    const earlier = await replay();
    if (earlier) return earlier;
    if (version.publication) {
      throw new LearnerRecordRefusal(
        'LEARNER_RECORD.VERSION.ALREADY_PUBLISHED',
      );
    }
    const newer = await this.prisma.learner_record_versions.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: scope.organizationId,
        record_id: version.record_id,
        record_version: { gt: version.record_version },
        publication: { is: {} },
      },
      select: { id: true },
    });
    if (newer) {
      throw new LearnerRecordRefusal('LEARNER_RECORD.VERSION.STALE');
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        // Asked again under the grant lock: withdrawn since means refused.
        if (
          !(await this.authority.isNamedApprover(
            scope.organizationId,
            family,
            actorUserId,
            tx,
          ))
        ) {
          throw new LearnerRecordRefusal('LEARNER_RECORD.APPROVER.NOT_NAMED');
        }
        const publication = await tx.learner_record_publications.create({
          data: {
            tenant_id: tenantId,
            organization_id: scope.organizationId,
            version_id: versionId,
            published_by: actorUserId,
            published_at: new Date(),
            intent_id: input.intent_id,
            intent_digest: digest,
          },
        });
        await writeActivityAudit(tx, {
          scope,
          actorUserId,
          action: 'learner.record.published',
          resourceType: family,
          resourceId: version.record_id,
          status: 'success',
          changes: { version: version.record_version },
        });
        return publicationView(publication);
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await replay();
      if (raced) return raced;
      throw new LearnerRecordRefusal(
        'LEARNER_RECORD.VERSION.ALREADY_PUBLISHED',
      );
    }
  }

  private async replayPublication(
    scope: LearnerRecordScope,
    intentId: string,
    digest: string,
  ) {
    const row = await this.prisma.learner_record_publications.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        intent_id: intentId,
      },
    });
    return row && publicationView(replayOrConflict(row, digest));
  }
}
