import { Prisma } from '@prisma/client';

/**
 * Narrow prefect_board projection served to STUDENT callers. Projects only the
 * non-PII board fields plus a narrowed student identity (id/first_name/
 * last_name). NEVER the full students row (national_id/date_of_birth/
 * guardian_*) nor its profiles relation.
 */
export const PREFECT_BOARD_SELECT = {
  id: true,
  position: true,
  academic_year_id: true,
  is_active: true,
  appointed_date: true,
  end_date: true,
  students: { select: { id: true, first_name: true, last_name: true } },
  academic_years: true,
} satisfies Prisma.prefect_boardSelect;
