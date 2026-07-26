export const REMINDER_INVOICE_PAGE_SIZE = 100;

interface ReminderInvoicePage<T> {
  data: T[] | null;
  error?: { message?: string } | null;
}

type PageFetcher<T> = (
  from: number,
  to: number,
) =>
  | ReminderInvoicePage<T>
  | PromiseLike<ReminderInvoicePage<T>>;

/**
 * Fetch every invoice candidate before applying the derived outstanding filter.
 *
 * PostgREST caps responses at `max_rows = 1000`, and non-owing invoices whose
 * lifecycle status is stale can share the same due-date window. A single query
 * followed by client-side filtering therefore lets those rows consume the cap
 * and hide a real debtor. Keep each page within BrightPath's 100-row list cap,
 * aggregate all pages, and surface every resolved `{ error }`.
 */
export async function fetchAllReminderInvoiceCandidates<T>(
  fetchPage: PageFetcher<T>,
): Promise<T[]> {
  const rows: T[] = [];
  let from = 0;

  for (;;) {
    const { data, error } = await fetchPage(
      from,
      from + REMINDER_INVOICE_PAGE_SIZE - 1,
    );
    if (error) {
      throw new Error(
        `Failed to fetch invoices: ${error.message ?? String(error)}`,
      );
    }

    const page = data ?? [];
    rows.push(...page);
    if (page.length < REMINDER_INVOICE_PAGE_SIZE) return rows;
    from += REMINDER_INVOICE_PAGE_SIZE;
  }
}
