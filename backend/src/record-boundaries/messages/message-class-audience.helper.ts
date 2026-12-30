import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { governedClassAssignmentsSql } from '../../hod/subject-assignments/subject-assignment.in-force.sql';
import { recordDigest } from '../record-boundary-common.helper';
import {
  MESSAGE_AUDIENCE_MAX_RECIPIENTS,
  type MessageExclusionReason,
} from './record-boundaries-messages.constants';

/**
 * Server-derived class audience (FR-025, FR-026, BP-MESSAGE-CLASS-001): the
 * guardians of learners currently enrolled in the class, in the class's own
 * school leaf. Nothing a caller sends contributes a recipient. Every statement
 * carries the tenant and the school (organization) predicate.
 */

export type RawQueryClient = Pick<Prisma.TransactionClient, '$queryRaw'>;

export interface ClassScope {
  tenantId: string;
  organizationId: string;
  classId: string;
}

interface CandidateRow {
  guardian_id: string;
  user_id: string | null;
  same_school: boolean;
  has_parent_role: boolean;
  has_profile: boolean;
}

export interface ClassAudiencePlan {
  recipientUserIds: string[];
  estimatedCount: number;
  excludedCount: number;
  exclusionCounts: Record<MessageExclusionReason, number>;
  audienceDigest: string;
}

/** The sender is currently assigned to teach the class (any live assignment path). */
export async function isSenderAssignedToClass(
  db: RawQueryClient,
  scope: ClassScope,
  senderId: string,
): Promise<boolean> {
  const { tenantId: t, organizationId: o, classId: c } = scope;
  const rows = await db.$queryRaw<Array<{ assigned: boolean }>>(Prisma.sql`
    SELECT EXISTS (
      SELECT 1
      FROM classes school_class
      WHERE school_class.id = ${c}::uuid
        AND school_class.tenant_id = ${t}::uuid
        AND school_class.organization_id = ${o}::uuid
        AND school_class.is_active = TRUE
        AND (
          EXISTS (
            SELECT 1 FROM staff teacher
            WHERE teacher.id = school_class.class_teacher_id
              AND teacher.user_id = ${senderId}::uuid
              AND teacher.tenant_id = ${t}::uuid
              AND teacher.organization_id = ${o}::uuid
              AND teacher.deleted_at IS NULL
          )
          OR EXISTS (
            SELECT 1
            FROM class_sections section
            LEFT JOIN staff section_teacher
              ON section_teacher.id = section.class_teacher_id
             AND section_teacher.tenant_id = ${t}::uuid
             AND section_teacher.organization_id = ${o}::uuid
             AND section_teacher.deleted_at IS NULL
            WHERE section.class_id = school_class.id
              AND section.tenant_id = ${t}::uuid
              AND section.is_active = TRUE
              AND (section.class_teacher_id = ${senderId}::uuid
                   OR section_teacher.user_id = ${senderId}::uuid)
          )
          OR EXISTS (
            SELECT 1 FROM subject_assignments assignment
            WHERE assignment.class_id = school_class.id
              AND assignment.tenant_id = ${t}::uuid
              AND assignment.teacher_user_id = ${senderId}::uuid
              AND assignment.is_active IS DISTINCT FROM FALSE
          )
          OR EXISTS (
            SELECT 1
            FROM staff_subject_assignments assignment
            JOIN staff assigned
              ON assigned.id = assignment.staff_id
             AND assigned.tenant_id = ${t}::uuid
             AND assigned.organization_id = ${o}::uuid
             AND assigned.deleted_at IS NULL
            WHERE assignment.class_id = school_class.id
              AND assignment.tenant_id = ${t}::uuid
              AND assigned.user_id = ${senderId}::uuid
          )
          OR EXISTS (
            SELECT 1
            FROM (${governedClassAssignmentsSql(t)}) governed
            WHERE governed.class_id = school_class.id
              AND governed.organization_id = ${o}::uuid
              AND governed.user_id = ${senderId}::uuid
          )
        )
    ) AS assigned
  `);
  return rows[0]?.assigned === true;
}

/** Guardian links of the class's currently enrolled learners, with flags. */
async function loadCandidates(
  db: RawQueryClient,
  scope: ClassScope,
): Promise<CandidateRow[]> {
  const { tenantId: t, organizationId: o, classId: c } = scope;
  return db.$queryRaw<CandidateRow[]>(Prisma.sql`
    SELECT DISTINCT ON (guardian.id)
      guardian.id AS guardian_id,
      guardian.user_id,
      bool_or(learner.organization_id = ${o}::uuid)
        OVER (PARTITION BY guardian.id) AS same_school,
      EXISTS (
        SELECT 1 FROM user_roles role_row
        WHERE role_row.user_id = guardian.user_id
          AND role_row.tenant_id = ${t}::uuid
          AND LOWER(BTRIM(role_row.role)) = 'parent'
          AND (role_row.organization_id IS NULL
               OR role_row.organization_id = ${o}::uuid)
      ) AS has_parent_role,
      EXISTS (
        SELECT 1 FROM profiles profile
        WHERE profile.id = guardian.user_id
          AND profile.tenant_id = ${t}::uuid
      ) AS has_profile
    FROM classes school_class
    JOIN class_sections section
      ON section.class_id = school_class.id
     AND section.tenant_id = ${t}::uuid
     AND section.is_active = TRUE
    JOIN student_enrollments enrollment
      ON enrollment.class_section_id = section.id
     AND enrollment.tenant_id = ${t}::uuid
     AND enrollment.deleted_at IS NULL
     AND enrollment.status IN ('active', 'enrolled')
    JOIN students learner
      ON learner.id = enrollment.student_id
     AND learner.tenant_id = ${t}::uuid
     AND learner.deleted_at IS NULL
    JOIN student_guardians link
      ON link.student_id = learner.id
     AND link.tenant_id = ${t}::uuid
    JOIN guardians guardian
      ON guardian.id = link.guardian_id
     AND guardian.tenant_id = ${t}::uuid
    WHERE school_class.id = ${c}::uuid
      AND school_class.tenant_id = ${t}::uuid
      AND school_class.organization_id = ${o}::uuid
      AND school_class.is_active = TRUE
    ORDER BY guardian.id
    LIMIT ${MESSAGE_AUDIENCE_MAX_RECIPIENTS + 1}
  `);
}

function exclusionOf(row: CandidateRow): MessageExclusionReason | null {
  if (!row.user_id || !row.has_profile) return 'no_account';
  if (!row.same_school) return 'cross_school_learner';
  if (!row.has_parent_role) return 'no_parent_role_in_school';
  return null;
}

/**
 * Derive and classify the class audience. Exclusions are counted by reason;
 * a cross-school guardian's identity is never stored or returned.
 */
export async function deriveClassAudience(
  db: RawQueryClient,
  scope: ClassScope,
): Promise<ClassAudiencePlan> {
  const rows = await loadCandidates(db, scope);
  if (rows.length > MESSAGE_AUDIENCE_MAX_RECIPIENTS) {
    throw new DomainException(
      ErrorCode.MESSAGE_AUDIENCE_SIZE_EXCEEDED,
      'This audience is larger than one message may address',
    );
  }
  const exclusionCounts: Record<MessageExclusionReason, number> = {
    no_account: 0,
    no_parent_role_in_school: 0,
    cross_school_learner: 0,
  };
  const recipients = new Set<string>();
  for (const row of rows) {
    const reason = exclusionOf(row);
    if (reason) exclusionCounts[reason] += 1;
    else recipients.add(row.user_id as string);
  }
  const recipientUserIds = [...recipients].sort();
  if (recipientUserIds.length === 0) {
    throw new DomainException(
      ErrorCode.MESSAGE_AUDIENCE_EMPTY,
      'No current recipient can receive this message',
    );
  }
  // Two guardian rows of one account collapse to one recipient, not an exclusion.
  const excludedCount = Object.values(exclusionCounts).reduce(
    (sum, n) => sum + n,
    0,
  );
  return {
    recipientUserIds,
    estimatedCount: recipientUserIds.length + excludedCount,
    excludedCount,
    exclusionCounts,
    audienceDigest: recordDigest({ scope, recipientUserIds, exclusionCounts }),
  };
}

/**
 * Of `userIds`, those who are CURRENTLY guardians of a learner enrolled in the
 * class in its school, with a parent role there (dispatch and read revalidation).
 */
export async function currentClassRecipientIds(
  db: RawQueryClient,
  scope: ClassScope,
  userIds: readonly string[],
): Promise<Set<string>> {
  if (userIds.length === 0) return new Set();
  const { tenantId: t, organizationId: o, classId: c } = scope;
  const rows = await db.$queryRaw<Array<{ user_id: string }>>(Prisma.sql`
    SELECT DISTINCT guardian.user_id
    FROM classes school_class
    JOIN class_sections section
      ON section.class_id = school_class.id
     AND section.tenant_id = ${t}::uuid
     AND section.is_active = TRUE
    JOIN student_enrollments enrollment
      ON enrollment.class_section_id = section.id
     AND enrollment.tenant_id = ${t}::uuid
     AND enrollment.deleted_at IS NULL
     AND enrollment.status IN ('active', 'enrolled')
    JOIN students learner
      ON learner.id = enrollment.student_id
     AND learner.tenant_id = ${t}::uuid
     AND learner.organization_id = ${o}::uuid
     AND learner.deleted_at IS NULL
    JOIN student_guardians link
      ON link.student_id = learner.id
     AND link.tenant_id = ${t}::uuid
    JOIN guardians guardian
      ON guardian.id = link.guardian_id
     AND guardian.tenant_id = ${t}::uuid
    WHERE school_class.id = ${c}::uuid
      AND school_class.tenant_id = ${t}::uuid
      AND school_class.organization_id = ${o}::uuid
      AND school_class.is_active = TRUE
      AND guardian.user_id IN (${Prisma.join(userIds.map((id) => Prisma.sql`${id}::uuid`))})
      AND EXISTS (
        SELECT 1 FROM user_roles role_row
        WHERE role_row.user_id = guardian.user_id
          AND role_row.tenant_id = ${t}::uuid
          AND LOWER(BTRIM(role_row.role)) = 'parent'
          AND (role_row.organization_id IS NULL
               OR role_row.organization_id = ${o}::uuid)
      )
  `);
  return new Set(rows.map((row) => row.user_id));
}
