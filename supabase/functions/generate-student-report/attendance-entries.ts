export interface StudentAttendanceEntry {
  id?: string;
  status: string;
  // supabase-js infers embedded relations as arrays when generated relation
  // metadata is unavailable; runtime PostgREST returns the many-to-one record.
  // The report only needs the entry status, so accept either representation.
  attendance_record?:
    | { date?: string | null }
    | Array<{ date?: string | null }>
    | null;
}

export interface AttendancePageResult {
  data: StudentAttendanceEntry[] | null;
  error: unknown;
}

export type FetchAttendancePage = (
  from: number,
  to: number,
) => PromiseLike<AttendancePageResult>;

const PAGE_SIZE = 100;

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return String(error);
}

/** Read every canonical entry in stable, bounded PostgREST pages. */
export async function fetchAllAttendanceEntries(
  fetchPage: FetchAttendancePage,
): Promise<StudentAttendanceEntry[]> {
  const rows: StudentAttendanceEntry[] = [];
  for (let from = 0;; from += PAGE_SIZE) {
    const { data, error } = await fetchPage(from, from + PAGE_SIZE - 1);
    if (error) {
      throw new Error(`attendance query failed: ${errorMessage(error)}`);
    }
    const page = data ?? [];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}
