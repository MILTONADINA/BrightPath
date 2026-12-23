import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import { LearnerRecordRefusal } from './learner-record.refusal';
import type {
  LearnerRecordDraft,
  LearnerRecordFamily,
  LearnerRecordScope,
} from './learner-record.types';

/**
 * The number of the version a draft creates. A new record starts at 1; a
 * correction or revocation must name the latest version it was read from.
 */
export async function nextVersion(
  prisma: PrismaService,
  scope: LearnerRecordScope,
  family: LearnerRecordFamily,
  draft: LearnerRecordDraft,
): Promise<number> {
  const revoking = draft.action === 'REVOKE';
  if (!draft.record_id) {
    if (revoking || draft.base_version !== undefined) {
      throw new BadRequestException('record_id is required');
    }
    return 1;
  }
  if (!draft.reason?.trim()) {
    throw new BadRequestException('A correction or revocation needs a reason');
  }
  const record = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    family,
    record_id: draft.record_id,
    student_id: draft.student_id,
  };
  const latest = await prisma.learner_record_versions.findFirst({
    where: record,
    orderBy: { record_version: 'desc' },
    select: { record_version: true },
  });
  if (!latest) throw new NotFoundException('Record not found');
  if (latest.record_version !== draft.base_version) {
    throw new LearnerRecordRefusal('LEARNER_RECORD.VERSION.STALE');
  }
  if (revoking) {
    const published = await prisma.learner_record_versions.findFirst({
      where: { ...record, publication: { is: {} } },
      orderBy: { record_version: 'desc' },
      select: { action: true },
    });
    if (published?.action !== 'SET') {
      throw new LearnerRecordRefusal(
        'LEARNER_RECORD.VERSION.NOTHING_TO_REVOKE',
      );
    }
  }
  return latest.record_version + 1;
}
