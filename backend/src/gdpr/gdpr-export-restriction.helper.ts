import type { PrismaService } from '../prisma/prisma.service';
import { readCompleteGdprRows } from './gdpr-complete-read.helper';
import {
  ERASURE_COMPLETED_EVENT,
  parseRecordedCounts,
} from './gdpr-erasure-case-outcome.helper';
import { CLINICAL_HISTORY_RESTRICTION_REASON } from './gdpr-erasure-outcome.helper';

type RestrictionReader = Pick<
  PrismaService,
  'security_audit_events' | 'clinic_visits'
>;

/**
 * Feature 83 FR-015 (features/feature-83-security-privacy-telemetry.md): "the
 * verified subject with a legal hold MUST receive a copy-by-copy completed or
 * lawful-restriction receipt"; US-83.8: the "receipt lists completed and
 * restricted copies". The access export therefore says that restricted
 * clinical history exists, how many visits and why, and carries none of its
 * content (FR-013: preservation does not justify continued access).
 *
 * After an erasure the subject's learner rows are anonymised
 * (students.profile_id is nulled), so the held visits cannot be found from the
 * subject any more. The durable link is the completion record each fulfilled
 * erasure case wrote for this subject (gdpr-erasure-case-outcome.helper); its
 * restricted count stays true because a restricted visit can be neither
 * deleted nor un-restricted (20261128103000, 20261128160000). A completion row
 * without recorded counts predates the restriction (visits were then deleted),
 * so it holds nothing restricted. Visits of the subject's current learner rows
 * that are restricted are counted live.
 */
export async function restrictedCopies(
  prisma: RestrictionReader,
  tenantId: string,
  userId: string,
  studentIds: string[],
): Promise<
  Array<{ dataClass: 'clinical_history'; records: number; reason: string }>
> {
  const completions = await readCompleteGdprRows((page) =>
    prisma.security_audit_events.findMany({
      // prisma-scan-allow-unbounded: INV-TRUTH-004 helper supplies take + id cursor.
      where: {
        tenant_id: tenantId,
        user_id: userId,
        event_type: ERASURE_COMPLETED_EVENT,
      },
      select: { id: true, metadata: true },
      ...page,
    }),
  );
  let records = await prisma.clinic_visits.count({
    where: {
      tenant_id: tenantId,
      student_id: { in: studentIds },
      restricted_at: { not: null },
    },
  });
  for (const completion of completions) {
    if (completion.metadata === null) continue;
    records += parseRecordedCounts(completion.metadata).clinicVisitsRestricted;
  }
  return records > 0
    ? [
        {
          dataClass: 'clinical_history',
          records,
          reason: CLINICAL_HISTORY_RESTRICTION_REASON,
        },
      ]
    : [];
}

/** The export audit fact's restricted part: class names and counts only. */
export function describeRestrictedCopies(
  copies: Array<{ dataClass: string; records: number }>,
): string {
  const listed = copies.map((c) => `${c.dataClass}(${c.records})`).join(', ');
  return `restricted ${listed || 'none'}`;
}
