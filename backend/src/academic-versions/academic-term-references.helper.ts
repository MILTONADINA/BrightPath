/**
 * BM-230 (PROVISIONAL): every column that can hold a school term id. A
 * publication retires a dropped term only when none of them names it; the spec
 * beside this file holds the list to the schema.
 */
import type { Prisma } from '@prisma/client';

export const TERM_REFERENCES = [
  ['assessments', 'term_id'],
  ['exam_sessions', 'term_id'],
  ['grades', 'term_id'],
  ['invoices', 'term_id'],
  ['lms_assignments', 'term_id'],
  ['student_achievements', 'term_id'],
  ['student_enrollments', 'term_id'],
  ['subject_assignments', 'term_id'],
  ['timetables', 'term_id'],
  ['university_exam_registrations', 'exam_period_id'],
  ['university_exam_timetable', 'exam_period_id'],
  ['exam_timetable_slots', 'term_id'],
  ['report_card_email_log', 'term_id'],
  ['assessment_definitions', 'period_id'],
  ['activity_participation_records', 'period_id'],
  ['admission_capacity_versions', 'period_id'],
  ['admission_capacity_reservations', 'period_id'],
  ['university_exam_components', 'exam_period_id'],
  ['timetable_versions', 'period_id'],
  ['timetable_publication_pointer', 'period_id'],
  ['finance_fee_items', 'term_id'],
  ['finance_obligation_batches', 'term_id'],
  ['learner_memberships', 'period_id'],
  ['report_card_issues', 'term_id'],
  ['collection_intents', 'term_id'],
  ['subscription_reactivations', 'new_term_id'],
  ['admission_publication_authorships', 'period_id'],
  ['learner_achievement_details', 'term_id'],
] as const;

type Finder = {
  findFirst(args: object): Promise<Record<string, unknown> | null>;
};

/** The first of `termIds` any row of the tenant names, or null. */
export async function findReferencedTerm(
  tx: Prisma.TransactionClient,
  tenantId: string,
  termIds: string[],
): Promise<string | null> {
  for (const [model, column] of TERM_REFERENCES) {
    const row = await (tx[model] as unknown as Finder).findFirst({
      where: { tenant_id: tenantId, [column]: { in: termIds } },
      select: { [column]: true },
    });
    if (row) return row[column] as string;
  }
  return null;
}
