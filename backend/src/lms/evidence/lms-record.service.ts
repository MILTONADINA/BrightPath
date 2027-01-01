import { Injectable, NotFoundException, Scope } from '@nestjs/common';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';
import { idempotencyFingerprint } from '../../common/idempotency-fingerprint.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { LMS_EVIDENCE_OPERATIONS } from './lms-evidence-contract';
import { LmsEvidenceWriter } from './lms-evidence-write.helper';
import { LmsRecordAuthority } from './lms-record-authority.service';
import {
  RECORD_DRAFT_CAPABILITY,
  recordRefused,
  type RecordFamily,
} from './lms-record.family';
import { recordHistory } from './lms-record-history.helper';
import { RECORD_RULES } from './lms-record.rules';
import type { RecordDraftInput } from './lms-record.dto';

@Injectable({ scope: Scope.REQUEST })
export class LmsRecordService {
  constructor(
    private readonly authority: LmsRecordAuthority,
    private readonly prisma: PrismaService,
  ) {}

  /** One intent, one content: stored with the person and school in the write. */
  async draft(family: RecordFamily, input: RecordDraftInput) {
    const scope = this.authority.scope();
    const capability = RECORD_DRAFT_CAPABILITY[family];
    const { intentId, ...body } = input;
    const digest = idempotencyFingerprint(capability, {
      person: scope.personId,
      school: scope.schoolId,
      body: { ...body },
    });
    const rules = RECORD_RULES[family];
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`audit_facts:${scope.tenantId}`}, 0))`;
      // Read again after the lock: a grant that ended while we waited refuses.
      await this.authority.require(capability, tx);
      const prior = await tx.lms_evidence_drafts.findFirst({
        where: { tenant_id: scope.tenantId, intent_id: intentId },
      });
      if (prior) {
        if (prior.request_digest !== digest)
          recordRefused('LMS_RECORD_INTENT_CONFLICT');
        return { id: prior.id, baseVersion: prior.base_version };
      }
      const school = {
        tenant_id: scope.tenantId,
        organization_id: scope.schoolId,
        family,
      };
      const content =
        input.action === 'withdraw'
          ? await tx.lms_evidence_drafts.findFirst({
              where: {
                ...school,
                id: input.targetDraftId ?? '',
                published_at: { not: null },
                action: 'set',
              },
            })
          : await rules.content(tx, scope, input.content);
      if (!content) recordRefused('LMS_RECORD_NOTHING_TO_WITHDRAW');
      if (rules.subjectPerson(content) === scope.personId)
        recordRefused('LMS_EVIDENCE_SELF_APPROVAL');
      const row = await tx.lms_evidence_drafts.create({
        data: {
          ...school,
          action: input.action,
          subject_key: rules.subjectKey(content),
          base_version: await rules.currentVersion(tx, scope, content),
          appeal_window_days: content.appeal_window_days,
          quarantine_hides_descendants: content.quarantine_hides_descendants,
          course_id: content.course_id,
          module_id: content.module_id,
          learner_id: content.learner_id,
          material_id: content.material_id,
          profile_id: content.profile_id,
          measurement_id: content.measurement_id,
          codec: content.codec,
          container: content.container,
          alternative_material_id: content.alternative_material_id,
          reason: input.reason,
          evidence_ref: input.evidenceRef,
          drafted_by: scope.personId,
          intent_id: intentId,
          request_digest: digest,
        },
      });
      await writeAuditWithFact(tx, {
        data: {
          tenant_id: scope.tenantId,
          school_id: scope.schoolId,
          user_id: scope.personId,
          action: capability,
          resource_type: 'LmsEvidenceDraft',
          resource_id: row.id,
          status: 'success',
          changes: { request_digest: digest, action: input.action },
        },
      });
      return { id: row.id, baseVersion: row.base_version };
    });
  }

  /** Only the newest draft of its chain, at the version reviewed, by another. */
  async publish(
    family: RecordFamily,
    draftId: string,
    intentId: string,
    baseVersion: number,
  ) {
    const scope = this.authority.scope();
    const rules = RECORD_RULES[family];
    const school = {
      tenant_id: scope.tenantId,
      organization_id: scope.schoolId,
      family,
    };
    const draft = await this.prisma.lms_evidence_drafts.findFirst({
      where: { ...school, id: draftId },
    });
    if (!draft) throw new NotFoundException();
    let writing = false;
    const writer = new LmsEvidenceWriter(
      this.prisma,
      this.authority.publisher(family),
    );
    const command = {
      organizationId: scope.schoolId,
      intentId,
      baseVersion,
      preparedBy: draft.drafted_by,
      reason: draft.reason,
      evidenceRef: draft.evidence_ref,
      draftId,
    };
    try {
      return await writer.write(
        family,
        {
          tenantId: scope.tenantId,
          personId: scope.personId,
          organizationIds: [scope.schoolId],
        },
        command,
        async (tx) => {
          // After the audit lock: the live grant and factor once more.
          await this.authority.require(LMS_EVIDENCE_OPERATIONS[family], tx);
          const now = await tx.lms_evidence_drafts.findFirst({
            where: { ...school, subject_key: draft.subject_key },
            orderBy: { seq: 'desc' },
          });
          if (now?.id !== draftId || now.published_at)
            recordRefused('LMS_RECORD_DRAFT_SUPERSEDED');
          if (rules.subjectPerson(now) === scope.personId)
            recordRefused('LMS_EVIDENCE_SELF_APPROVAL');
          const current = await rules.currentVersion(tx, scope, now);
          if (baseVersion !== now.base_version || current !== baseVersion)
            recordRefused('LMS_EVIDENCE_VERSION_STALE');
          writing = true;
          const version = current + 1;
          const action = now.action === 'set' ? 'set' : 'withdraw';
          const id = await rules.publish(tx, scope, now, action, version);
          await tx.lms_evidence_drafts.update({
            where: { id: draftId, tenant_id: scope.tenantId },
            data: {
              published_by: scope.personId,
              published_at: new Date(),
              result_version: version,
            },
          });
          return { id, version, supersedesId: null };
        },
      );
    } catch (error) {
      if (!writing && error instanceof Error)
        Object.assign(error, { provenNoEffect: true });
      throw error;
    }
  }

  list(family: RecordFamily, after?: string) {
    return recordHistory(this.prisma, this.authority.scope(), family, after);
  }
}
