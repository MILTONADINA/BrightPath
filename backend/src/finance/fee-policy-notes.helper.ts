import { legacyCohortWhere } from '../finance-collection/obligations/finance-obligation-capture.helper';
import type { PublishedVersion } from '../finance-collection/obligations/finance-obligation-capture.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { billingPeriod } from './fee-billing-period.helper';
import { TERMINAL_CREDIT_STATUSES } from './invoice-status';

/** Billed lines and learners read for one draft. */
const ROWS = 20_000;

interface Draft {
  status: string;
  policy_id: string;
  organization_id: string | null;
  academic_year_id: string;
  cohort_all_grades: boolean;
  cohort_grade_level_id: string | null;
  fee_structure_ids: string[];
  fee_item_ids: string[];
}

/**
 * features/feature-19 FR-019.i: what publishing would bill to whom. Read for a
 * draft that adds a fee to a policy that already billed others: for each fee
 * already billed, how many learners of the draft's grades are not billed it.
 */
export async function billingNotes(
  prisma: PrismaService,
  tenantId: string,
  draft: Draft,
): Promise<string[]> {
  const school = draft.organization_id;
  if (draft.status !== 'draft' || !school) return [];
  const lines = await prisma.invoice_items.findMany({
    where: {
      tenant_id: tenantId,
      invoices: {
        is: {
          tenant_id: tenantId,
          organization_id: school,
          academic_year_id: draft.academic_year_id,
          deleted_at: null,
          status: { notIn: TERMINAL_CREDIT_STATUSES },
          fee_policy_versions: { is: { policy_id: draft.policy_id } },
        },
      },
    },
    select: {
      fee_structure_id: true,
      source_fee_item_id: true,
      invoices: { select: { student_id: true } },
    },
    take: ROWS,
  });
  const billed = new Map<string, Set<string>>();
  for (const line of lines) {
    const id = line.source_fee_item_id ?? line.fee_structure_id;
    const student = line.invoices?.student_id;
    if (!id || !student) continue;
    billed.set(id, (billed.get(id) ?? new Set()).add(student));
  }
  const held = [...draft.fee_structure_ids, ...draft.fee_item_ids];
  // Nothing new beside what was billed: nobody is charged anything unexpected.
  if (billed.size === 0 || held.every((id) => billed.has(id))) return [];
  const cohort = await prisma.student_enrollments.findMany({
    where: legacyCohortWhere(
      tenantId,
      {
        organizationId: school,
        academicYearId: draft.academic_year_id,
        cohortAllGrades: draft.cohort_all_grades,
        cohortGradeLevelId: draft.cohort_grade_level_id,
      } as PublishedVersion,
      null,
    ),
    select: { student_id: true },
    distinct: ['student_id'],
    take: ROWS,
  });
  const ids = [...billed.keys()];
  const [structures, items] = await Promise.all([
    prisma.fee_structures.findMany({
      where: { id: { in: ids }, tenant_id: tenantId },
      select: { id: true, name: true, billing_frequency: true },
      take: ids.length,
    }),
    prisma.finance_fee_items.findMany({
      where: { id: { in: ids }, tenant_id: tenantId, organization_id: school },
      select: { id: true, name: true, term_id: true },
      take: ids.length,
    }),
  ]);
  const fees = [
    ...structures.map((fee) => ({
      ...fee,
      perTerm: billingPeriod(fee.billing_frequency) === 'TERM',
    })),
    ...items.map((fee) => ({ ...fee, perTerm: !!fee.term_id })),
  ];
  return fees.map((fee) => {
    const missing = cohort.filter(
      (row) => !billed.get(fee.id)!.has(row.student_id),
    ).length;
    const again = fee.perTerm
      ? ' It is a per-term fee, so keeping it charges it again next term.'
      : '';
    return `'${fee.name}' is already billed to some learners, and ${missing} learner(s) of this draft's grades are not billed it yet: kept in this version, they are charged it too; left out, they are never charged it.${again}`;
  });
}
