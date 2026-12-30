import type { PrismaService } from '../prisma/prisma.service';
import {
  type AssignmentSchool,
  assignmentTargetNames,
  employmentStaffNames,
  staffNamesByAccount,
} from './assignment-names.helper';

interface HistoryRow {
  staff_user_id?: string | null;
  employment_id?: string | null;
  kind?: string;
  target_id?: string | null;
}

/** The page of history rows with the person's name, and for staff the target's. */
export async function namedHistory<T extends HistoryRow>(
  prisma: PrismaService,
  school: AssignmentSchool,
  rows: T[],
) {
  const byAccount = await staffNamesByAccount(
    prisma,
    school,
    rows.map((row) => row.staff_user_id),
  );
  const byEmployment = await employmentStaffNames(
    prisma,
    school,
    rows.map((row) => row.employment_id),
  );
  const targets = await assignmentTargetNames(prisma, school, rows);
  return rows.map((row) => ({
    ...row,
    staff_name:
      byAccount.get(row.staff_user_id ?? '') ??
      byEmployment.get(row.employment_id ?? '') ??
      null,
    ...('target_id' in row
      ? { target_name: targets.get(row.target_id ?? '') ?? null }
      : {}),
  }));
}
