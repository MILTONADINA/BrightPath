export const OFFERING_SELECT = {
  id: true,
  programme_ref: true,
  title: true,
  audience: true,
  status: true,
  published_from: true,
  published_to: true,
} as const;

/** Minimum disclosure: the inquiry view carries no applicant, case or staff field. */
export function inquiryView(row: {
  id: string;
  programme_ref: string;
  title: string;
  published_from: Date;
  published_to: Date | null;
}) {
  return {
    id: row.id,
    programme_ref: row.programme_ref,
    title: row.title,
    published_from: row.published_from.toISOString(),
    published_to: row.published_to?.toISOString() ?? null,
  };
}
