import { UnprocessableEntityException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  GUARDIAN_PATH_PROJECTION,
  narrowGuardianRecipientPairs,
} from '../../identity/learner-relationship-path-narrowing.helper';

/** A larger class is refused whole, never cut short. */
export const BULK_NOTICE_LEARNER_MAX = 500;
const LINK_MAX = 2000;

function tooLarge(): never {
  throw new UnprocessableEntityException('BULK_NOTICE_AUDIENCE_TOO_LARGE');
}

/**
 * features/feature-09 FR-029/FR-030: the guardian accounts of the learners now
 * enrolled in one stored class, under the tenant and school predicates.
 */
export async function resolveBulkNoticeRecipients(
  tx: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
  classId: string,
): Promise<string[]> {
  const links = await resolveBulkNoticeLinks(
    tx,
    tenantId,
    organizationId,
    classId,
  );
  return [...new Set(links.map((link) => link.userId))].sort();
}

/** One guardian account reached through one enrolled learner. */
export interface BulkNoticeLink {
  userId: string;
  guardianId: string;
  learnerId: string;
}

/** The same audience, one entry per guardian and learner. */
export async function resolveBulkNoticeLinks(
  tx: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
  classId: string,
): Promise<BulkNoticeLink[]> {
  const enrolled = await tx.student_enrollments.findMany({
    where: {
      tenant_id: tenantId,
      status: 'enrolled',
      deleted_at: null,
      class_sections: { class_id: classId, tenant_id: tenantId },
      students: {
        tenant_id: tenantId,
        organization_id: organizationId,
        deleted_at: null,
      },
    },
    select: { student_id: true },
    take: BULK_NOTICE_LEARNER_MAX + 1,
  });
  const studentIds = [...new Set(enrolled.map((row) => row.student_id))];
  if (enrolled.length > BULK_NOTICE_LEARNER_MAX) tooLarge();
  if (studentIds.length === 0) return [];
  const links = await tx.student_guardians.findMany({
    where: { tenant_id: tenantId, student_id: { in: studentIds } },
    select: {
      student_id: true,
      guardian_id: true,
      guardians: { select: { user_id: true } },
    },
    take: LINK_MAX + 1,
  });
  if (links.length > LINK_MAX) tooLarge();
  return narrowGuardianRecipientPairs(
    tx,
    tenantId,
    [organizationId],
    links.flatMap((link) =>
      link.guardians?.user_id
        ? [
            {
              userId: link.guardians.user_id,
              guardianId: link.guardian_id,
              learnerId: link.student_id,
            },
          ]
        : [],
    ),
    GUARDIAN_PATH_PROJECTION,
  );
}
