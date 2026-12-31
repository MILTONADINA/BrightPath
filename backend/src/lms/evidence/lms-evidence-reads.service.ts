import { LMS_APPROVER_FAMILIES } from '../lms-approver-families';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { LmsLifecycleEvidenceAuthority } from '../lms-lifecycle-approvers';
import type {
  EvidenceActor,
  EvidenceTx,
  LmsEvidenceAuthority,
} from './lms-evidence-contract';
import {
  completionView,
  completionWhere,
  discussionView,
  mediaView,
  mediaWhere,
  type CompletionKey,
  type MediaKey,
} from './lms-evidence-views.helper';
import { evidenceRefused } from './lms-evidence-write.helper';
import {
  historyLimit,
  historyPage,
  olderThan,
  type HistoryWindow,
} from '../lms-history-page';

export interface EvidenceReader extends EvidenceActor {
  schoolId: string;
}

const READ_OPERATIONS = {
  discussion: 'lms.discussion.policy.read',
  completion: 'lms.completion.evidence.read',
  media: 'lms.media.representation.read',
} as const;

const scopeOf = (reader: EvidenceReader) => ({
  tenant_id: reader.tenantId,
  organization_id: reader.schoolId,
});

function found<T>(row: T | null): T {
  if (!row) throw new NotFoundException();
  return row;
}

/**
 * Current, history and exact-version evidence, for the family's named approver.
 * Admission and the grant are checked on the transaction that reads. A read
 * without a version answers the latest one.
 */
@Injectable()
export class LmsEvidenceReads {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authority: LmsLifecycleEvidenceAuthority,
  ) {}

  private async read<T>(
    reader: EvidenceReader,
    family: keyof typeof READ_OPERATIONS,
    query: (tx: EvidenceTx) => Promise<T>,
  ): Promise<T> {
    const authority: LmsEvidenceAuthority = this.authority;
    const admitted = await authority.isOperationAdmitted(
      READ_OPERATIONS[family],
      reader,
      reader.schoolId,
    );
    if (!admitted) evidenceRefused('LMS_EVIDENCE_OPERATION_NOT_AVAILABLE');
    return this.prisma.$transaction(async (tx) => {
      await authority.isNamedApprover(
        reader.schoolId,
        LMS_APPROVER_FAMILIES[family],
        reader.personId,
        reader.tenantId,
        tx,
      );
      return query(tx);
    });
  }

  discussionHistory(reader: EvidenceReader, page: HistoryWindow) {
    return this.read(reader, 'discussion', async (tx) => {
      const limit = historyLimit(page);
      const rows = await tx.lms_discussion_policy_versions.findMany({
        where: { ...scopeOf(reader), version: olderThan(page) },
        orderBy: { version: 'desc' },
        take: limit + 1,
      });
      return historyPage(rows.map(discussionView), limit);
    });
  }

  discussion(reader: EvidenceReader, version?: number) {
    return this.read(reader, 'discussion', async (tx) => {
      const row = await tx.lms_discussion_policy_versions.findFirst({
        where: { ...scopeOf(reader), version },
        orderBy: { version: 'desc' },
      });
      return discussionView(found(row));
    });
  }

  completionHistory(
    reader: EvidenceReader,
    key: CompletionKey,
    page: HistoryWindow,
  ) {
    return this.read(reader, 'completion', async (tx) => {
      const limit = historyLimit(page);
      const rows = await tx.lms_completion_evidence.findMany({
        where: {
          ...scopeOf(reader),
          ...completionWhere(key),
          evidence_version: olderThan(page),
        },
        orderBy: { evidence_version: 'desc' },
        take: limit + 1,
      });
      return historyPage(rows.map(completionView), limit);
    });
  }

  completion(reader: EvidenceReader, key: CompletionKey, version?: number) {
    return this.read(reader, 'completion', async (tx) => {
      const row = await tx.lms_completion_evidence.findFirst({
        where: {
          ...scopeOf(reader),
          ...completionWhere(key),
          evidence_version: version,
        },
        orderBy: { evidence_version: 'desc' },
      });
      return completionView(found(row));
    });
  }

  mediaHistory(reader: EvidenceReader, key: MediaKey, page: HistoryWindow) {
    return this.read(reader, 'media', async (tx) => {
      const limit = historyLimit(page);
      const rows = await tx.lms_media_representations.findMany({
        where: {
          ...scopeOf(reader),
          ...mediaWhere(key),
          version_no: olderThan(page),
        },
        orderBy: { version_no: 'desc' },
        take: limit + 1,
      });
      return historyPage(rows.map(mediaView), limit);
    });
  }

  media(reader: EvidenceReader, key: MediaKey, version?: number) {
    return this.read(reader, 'media', async (tx) => {
      const row = await tx.lms_media_representations.findFirst({
        where: {
          ...scopeOf(reader),
          ...mediaWhere(key),
          version_no: version,
        },
        orderBy: { version_no: 'desc' },
      });
      return mediaView(found(row));
    });
  }
}
