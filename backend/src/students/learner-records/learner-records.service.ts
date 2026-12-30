import { randomUUID } from 'node:crypto';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  isUniqueViolation,
  writeActivityAudit,
} from '../../activities/activities-leaf.helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  LEARNER_RECORD_AUTHORITY,
  type LearnerRecordAuthorityPort,
} from './learner-record-authority.port';
import {
  assertContentReferences,
  assertFamilyContent,
  createContent,
} from './learner-record-content.helper';
import { nextVersion } from './learner-record-next-version.helper';
import { versionView } from './learner-record.view';
import {
  replayOrConflict,
  requestDigest,
} from './learner-record-replay.helper';
import { LearnerRecordRefusal } from './learner-record.refusal';
import type {
  LearnerRecordDraft,
  LearnerRecordFamily,
  LearnerRecordScope,
} from './learner-record.types';

/**
 * Feature 03 FR-011, FR-012: draft one immutable version of a learner record.
 * Nothing is updated or deleted; publication is a separate person's act.
 */
@Injectable()
export class LearnerRecordsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(LEARNER_RECORD_AUTHORITY)
    private readonly authority: LearnerRecordAuthorityPort,
  ) {}

  async draft(
    tenantId: string,
    actorUserId: string,
    family: LearnerRecordFamily,
    draft: LearnerRecordDraft,
  ) {
    const organizationId = await this.authority.draftingSchoolId(
      tenantId,
      actorUserId,
      family,
    );
    if (!organizationId) {
      throw new LearnerRecordRefusal('LEARNER_RECORD.AUTHORITY.NOT_GRANTED');
    }
    const scope = { tenantId, organizationId };
    const action = draft.action ?? 'SET';
    if (action === 'SET') assertFamilyContent(family, draft);
    const digest = requestDigest({ ...draft, action, family, actorUserId });
    const replay = () => this.replayDraft(scope, draft.intent_id, digest);
    const earlier = await replay();
    if (earlier) return earlier;

    const learner = await this.prisma.students.findFirst({
      where: {
        id: draft.student_id,
        tenant_id: tenantId,
        organization_id: organizationId,
      },
      select: { deleted_at: true },
    });
    // A withdrawn learner's records can still be corrected or revoked, but
    // no new record is started for them.
    if (!learner || (learner.deleted_at && !draft.record_id)) {
      throw new NotFoundException('Student not found');
    }
    // A revocation carries no content, whatever the caller sent.
    const content = action === 'SET' ? draft : { ...draft, ...NO_CONTENT };
    await assertContentReferences(this.prisma, scope, content);
    const recordVersion = await nextVersion(this.prisma, scope, family, draft);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.learner_record_versions.create({
          data: {
            tenant_id: tenantId,
            organization_id: organizationId,
            family,
            record_id: draft.record_id ?? randomUUID(),
            student_id: draft.student_id,
            record_version: recordVersion,
            action,
            reason: draft.reason,
            drafted_by: actorUserId,
            intent_id: draft.intent_id,
            intent_digest: digest,
          },
        });
        await createContent(tx, scope, row.id, content);
        await writeActivityAudit(tx, {
          scope,
          actorUserId,
          action: 'learner.record.drafted',
          resourceType: family,
          resourceId: row.record_id,
          status: 'success',
          changes: { version: recordVersion },
        });
        return versionView(row);
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await replay();
      if (raced) return raced;
      throw new LearnerRecordRefusal('LEARNER_RECORD.VERSION.STALE');
    }
  }

  private async replayDraft(
    scope: LearnerRecordScope,
    intentId: string,
    digest: string,
  ) {
    const row = await this.prisma.learner_record_versions.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        intent_id: intentId,
      },
    });
    return row && versionView(replayOrConflict(row, digest));
  }
}

const NO_CONTENT = {
  achievement: undefined,
  certificate: undefined,
  membership: undefined,
};
