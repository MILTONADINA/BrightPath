import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationDeliveryService } from './notification-delivery.service';
import { loadFanOutPolicy } from './notification-fanout-policy.helper';
import {
  assertAssessmentReleasable,
  type GradeReleaseCaller,
} from './notification-grade-release-guard';
import { assertLearnerGradesPublished } from '../academic-publication/learner-grade-publication.helper';
import { gradeReleaseCoveredGrades } from './learner-grade-notification-coverage.helper';
import {
  claimGradeReleaseRecipients,
  releaseGradeReleaseClaims,
} from './notification-grade-release-claim.helper';

const COMPLETED_STATUSES = ['sent', 'delivered', 'read'];

/**
 * Fan out a released assessment and return only recipients whose notification
 * is already complete or was delivered now. Failed/suppressed recipients stay
 * retryable; otherwise one failed row poisoned every later release attempt.
 */
export async function fanOutGradeRelease(
  prisma: PrismaService,
  delivery: NotificationDeliveryService,
  tenantId: string,
  assessmentId: string,
  caller: GradeReleaseCaller,
): Promise<number> {
  // R67 (AUTHZ): block a false/premature fan-out for an unpublished or foreign
  // assessment (would otherwise poison the legitimate release). SEC-F13: the
  // caller must be authorized over this assessment; labels come from the record.
  const { assessmentName, courseName, className } =
    await assertAssessmentReleasable(prisma, tenantId, assessmentId, caller);
  // Follow-up 2 (FR-014, FR-009): `is_published` is a legacy fact, never a
  // publication fact. The push tells learners and guardians about grades, so
  // it is refused (to the staff caller) unless every grade it covers is
  // published to them through academic-publication: today it refuses before
  // any recipient read, claim or send.
  await assertLearnerGradesPublished(prisma, tenantId, () =>
    gradeReleaseCoveredGrades(prisma, tenantId, assessmentId),
  );
  // R31-01/R32 (DELIVERY DROP): recipients = students.profile_id (the
  // public_users.id notifications.recipient_id FKs, never students.id). Resolve
  // the FULL DISTINCT recipient set DB-side with NO cap (INV-TRUTH-004: the old
  // take:1000 silently dropped recipients; DISTINCT dedups per assessment).
  // Prisma runs as service_role and bypasses RLS. Every joined model therefore
  // carries its own tenant predicate: drifted student/profile links must never
  // turn a tenant-A grade release into a push to a tenant-B identity.
  const rows = await prisma.$queryRaw<Array<{ profile_id: string }>>(
    Prisma.sql`
      SELECT DISTINCT p.id AS profile_id
      FROM grades g
      JOIN students s
        ON s.id = g.student_id
       AND s.tenant_id = ${tenantId}::uuid
      JOIN profiles p
        ON p.id = s.profile_id
       AND p.tenant_id = ${tenantId}::uuid
      WHERE g.assessment_id = ${assessmentId}::uuid
        AND g.tenant_id = ${tenantId}::uuid
        AND g.deleted_at IS NULL
        AND s.deleted_at IS NULL -- R64: no push to withdrawn (soft-deleted) students
    `,
  );
  const recipientIds = [
    ...new Set(
      rows.map((r) => r.profile_id).filter((id): id is string => Boolean(id)),
    ),
  ];
  if (!recipientIds.length) return 0;

  // Legacy compatibility: the migration backfills durable claims from these
  // successful rows, while this read keeps a partially migrated/test database
  // from re-sending already completed recipients.
  const completed = await prisma.notifications.findMany({
    // INV-TRUTH-004: multiple completed attempts for one recipient must not
    // consume a row cap and hide another completed recipient, which would
    // trigger a duplicate notification on retry.
    where: {
      tenant_id: tenantId,
      recipient_id: { in: recipientIds },
      status: { in: COMPLETED_STATUSES },
      AND: [
        { metadata: { path: ['assessment_id'], equals: assessmentId } },
        { metadata: { path: ['type'], equals: 'grade_release' } },
      ],
    },
    select: { recipient_id: true },
    distinct: ['recipient_id'],
    // prisma-scan-allow-unbounded: recipient_id is bounded by the complete
    // release audience; all matching history is needed before DISTINCT.
  });
  const completedIds = new Set(completed.map((n) => n.recipient_id));
  const pendingIds = recipientIds.filter((id) => !completedIds.has(id));
  if (!pendingIds.length) return completedIds.size;

  // INV-CONC-001/002: reserve in the database BEFORE the push. This unique
  // claim is the arbiter across processes; the completed-row read above is not.
  const claimedIds = await claimGradeReleaseRecipients(
    prisma,
    tenantId,
    assessmentId,
    pendingIds,
  );
  if (!claimedIds.length) return completedIds.size;

  const { prefsByUser, optOutsByUser } = await loadFanOutPolicy(
    prisma,
    claimedIds,
    tenantId,
  );
  const attempts = await Promise.allSettled(
    claimedIds.map((userId) =>
      delivery.sendNotification(
        {
          tenantId,
          userId,
          title: 'Grades Released',
          message: `Grades for ${assessmentName} (${courseName || ''} - ${className || ''}) have been released. View your results now.`,
          type: 'info',
          category: 'grade',
          channels: ['push'],
          data: {
            assessment_id: assessmentId,
            assessment_name: assessmentName,
            course_name: courseName,
            class_name: className,
            type: 'grade_release',
          },
          sender: { actorId: caller.userId },
        },
        prefsByUser.get(userId) ?? null,
        optOutsByUser.get(userId) ?? new Set(),
      ),
    ),
  );
  // A fulfilled failed/suppressed outcome proves no channel effect occurred, so
  // it is safe to release for retry. A rejection is ambiguous (it may follow a
  // successful push and failed reconciliation), so its durable claim remains.
  const retryableIds = attempts.flatMap((attempt, index) =>
    attempt.status === 'fulfilled' && attempt.value !== 'sent'
      ? [claimedIds[index]]
      : [],
  );
  await releaseGradeReleaseClaims(prisma, tenantId, assessmentId, retryableIds);
  const sentNow = attempts.filter(
    (attempt) => attempt.status === 'fulfilled' && attempt.value === 'sent',
  ).length;
  return completedIds.size + sentNow;
}
