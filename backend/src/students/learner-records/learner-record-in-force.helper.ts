import { assertMaterializationWithinLimit } from '../../common/materialization-limit.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  VERSION_CONTENT_INCLUDE,
  type LearnerRecordVersionRow,
} from './learner-record-content.helper';
import type { LearnerRecordFamily } from './learner-record.types';

const BATCH = 500;

/**
 * FR-014: for each record the highest version published at or before `at`,
 * leaving out records whose version in force is a revocation. A draft is never
 * returned. Every batch is read, so the answer is never cut short; past the
 * shared materialisation ceiling it is refused (INV-TRUTH-006).
 */
export async function versionsInForce(
  prisma: PrismaService,
  // No organizationId only for a caller with tenant-wide school authority.
  scope: { tenantId: string; organizationId?: string | { in: string[] } },
  family: LearnerRecordFamily,
  filter: { student_id?: string },
  at: Date = new Date(),
): Promise<LearnerRecordVersionRow[]> {
  const newest = new Map<string, LearnerRecordVersionRow>();
  let after: string | undefined;
  let read = 0;
  for (;;) {
    const batch = await prisma.learner_record_versions.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        family,
        ...filter,
        publication: { is: { published_at: { lte: at } } },
      },
      include: VERSION_CONTENT_INCLUDE,
      orderBy: { id: 'asc' },
      take: BATCH,
      ...(after ? { cursor: { id: after }, skip: 1 } : {}),
    });
    assertMaterializationWithinLimit(
      read,
      batch.length,
      'Learner records in force',
    );
    read += batch.length;
    for (const row of batch) {
      const held = newest.get(row.record_id);
      if (!held || held.record_version < row.record_version) {
        newest.set(row.record_id, row);
      }
    }
    if (batch.length < BATCH) break;
    after = batch[batch.length - 1].id;
  }
  return [...newest.values()].filter((row) => row.action === 'SET');
}
