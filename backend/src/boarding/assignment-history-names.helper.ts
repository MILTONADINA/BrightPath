import type { PrismaService } from '../prisma/prisma.service';
import {
  type AssignmentSchool,
  assignmentTargetNames,
  dormitoryNames,
  employmentStaffNames,
  staffNamesByAccount,
} from './assignment-names.helper';

interface HistoryRow {
  staff_user_id?: string | null;
  dormitory_id?: string | null;
  employment_id?: string | null;
  kind?: string;
  target_id?: string | null;
}

/** A page of history rows with the person and the house or post by name. */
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
  const dormitories = await dormitoryNames(
    prisma,
    school,
    rows.map((row) => row.dormitory_id),
  );
  const targets = await assignmentTargetNames(prisma, school, rows);
  return rows.map((row) => ({
    ...row,
    who_name:
      byAccount.get(row.staff_user_id ?? '') ??
      byEmployment.get(row.employment_id ?? '') ??
      null,
    where_name:
      dormitories.get(row.dormitory_id ?? '') ??
      targets.get(row.target_id ?? '') ??
      null,
  }));
}
