import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { readCompleteGdprRows } from './gdpr-complete-read.helper';
import { assertApprovedErasureCase } from './gdpr-erasure-case.guard';
import {
  ERASURE_COMPLETED_EVENT,
  parseRecordedCounts,
} from './gdpr-erasure-case-outcome.helper';
import type { GdprActorContext } from './gdpr-subject-organization.guard';
import {
  restrictedCopies,
  describeRestrictedCopies,
} from './gdpr-export-restriction.helper';

/** Feature 83 FR-013/FR-015: erasure removes live membership, not the right to
 * its restriction receipt. Historical provenance authorizes only the receipt;
 * it never restores the anonymized learner link or authorizes another erasure.
 * Every completion must bind this exact tenant/subject to an approved case in
 * the caller's current school scope. An audit row alone grants no authority.
 */
export async function assertErasedSubjectReceiptAuthority(
  prisma: Pick<
    PrismaService,
    'security_audit_events' | 'rights_cases' | 'students'
  >,
  subjectUserId: string,
  tenantId: string,
  actor: GdprActorContext,
): Promise<void> {
  const completions = await readCompleteGdprRows((page) =>
    prisma.security_audit_events.findMany({
      // prisma-scan-allow-unbounded: the bounded completeness pager supplies take/cursor.
      where: {
        tenant_id: tenantId,
        user_id: subjectUserId,
        event_type: ERASURE_COMPLETED_EVENT,
      },
      select: { id: true, metadata: true },
      ...page,
    }),
  );
  if (completions.length === 0)
    throw new NotFoundException('User not found in this tenant');
  for (const { metadata } of completions) {
    if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata))
      throw new NotFoundException('User not found in this tenant');
    const caseId = metadata.rights_case_id;
    if (typeof caseId !== 'string')
      throw new NotFoundException('User not found in this tenant');
    parseRecordedCounts(metadata);
    try {
      await assertApprovedErasureCase(
        prisma,
        tenantId,
        subjectUserId,
        caseId,
        actor,
      );
    } catch (refusal) {
      // No existence oracle: wrong school and unapproved case read as absent.
      if (refusal instanceof ForbiddenException)
        throw new NotFoundException('User not found in this tenant');
      throw refusal;
    }
  }
}

/** No live tenant membership means receipt-only, never a business-data export. */
export async function exportErasedSubjectReceipt(
  prisma: Pick<PrismaService, 'security_audit_events' | 'clinic_visits'>,
  subjectUserId: string,
  tenantId: string,
  format: string,
) {
  const restricted = await restrictedCopies(
    prisma,
    tenantId,
    subjectUserId,
    [],
  );
  const data = {
    profile: null,
    enrollments: [],
    grades: [],
    attendance: [],
    medicalRecords: [],
    notifications: [],
    consents: [],
    parentalConsents: [],
    restricted,
    exportedAt: new Date().toISOString(),
    format,
  };
  await prisma.security_audit_events.create({
    data: {
      tenant_id: tenantId,
      user_id: subjectUserId,
      event_type: 'data_export_completed',
      severity: 'medium',
      description: `Erased subject restriction receipt in ${format} format; ${describeRestrictedCopies(restricted)}`,
      resolved: true,
    },
  });
  return { success: true, data };
}
