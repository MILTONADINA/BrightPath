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
  appointed_by: true,
  end_date: true,
  // Board attributes the portal renders (category/house/responsibilities).
  category: true,
  house_name: true,
  responsibilities: true,
  // Prefect board is a public display — the prefect's photo is shown. Still no
  // admission_number / national_id / dob / guardian_* / profiles.
  students: {
    select: { id: true, first_name: true, last_name: true, photo_url: true },
  },
  academic_years: true,
} satisfies Prisma.prefect_boardSelect;
