/**
 * SetupChecklist completion derivation.
 *
 * Every item's done-state is computed from the same data the admin dashboard
 * and its linked pages already load through React Query:
 *
 * - add_class / add_students: /analytics/dashboard/stats (the exact data the
 *   dashboard tiles render, via `useSchoolStats`).
 * - invite_teacher: GET /staff?isTeachingStaff=true — done only once at least
 *   one TEACHING staff member exists (the analytics totalStaff count also
 *   covers non-teaching admins, so it cannot prove a teacher was invited).
 * - setup_fees: GET /finance/fee-structures (via `useFeeStructures`).
 * - academic_year: GET /academic/years (via `useAcademicYearsDirect`).
 * - integrations: done once M-Pesa, SMS, or WhatsApp is configured.
 *
 * `null` means "cannot be determined from any existing endpoint" (pending,
 * error, or no route): the item must render unchecked, stay disabled, and
 * never count toward the "N of M completed" progress — a flag no one sets
 * must not be able to claim a task is done.
 */
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useSchoolStats } from "@/hooks/useSchoolStats";
import { useFeeStructures, useAcademicYearsDirect } from "@/hooks/useFees";
import { useStaffPage } from "@/hooks/queries/useStaff";
import {
  fetchMpesaSettings,
  fetchSmsSettings,
  fetchWhatsappSettings,
} from "@/lib/api/settings";

/** Done states the checklist can express: `null` = undetermined. */
export type SetupCompletion = number | boolean | null;

/** True once at least `atLeast` entities exist; `null` = not yet known. */
export function isSetupDone(
  value: number | boolean | null,
  atLeast = 1,
): boolean {
  if (value === null) return false;
  return typeof value === "boolean" ? value : value >= atLeast;
}

/** 5 minutes: the dashboard must not refetch on every render. */
const CHECKLIST_STALE_TIME = 5 * 60 * 1000;

/**
 * Uses the SAME query key as the settings screens (`mpesa-settings`,
 * `sms-settings`, `whatsapp-settings`), so every existing save that
 * invalidates that key also refreshes the checklist. The production query
 * client does not refetch on mount or focus, so a private key would stay stale.
 */
function useIntegrationConfigured(
  key: "mpesa-settings" | "sms-settings" | "whatsapp-settings",
  fetcher: () => Promise<{ is_configured?: boolean | null } | null>,
) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: [key],
    queryFn: fetcher,
    enabled: !!profile?.tenant_id,
    staleTime: CHECKLIST_STALE_TIME,
  });
}

/**
 * Live per-item completion for the dashboard checklist.
 *
 * `determine` returns `null` while a query is pending or errored, so the
 * caller renders the item unchecked, disabled, and out of the count.
 */
export function useSetupChecklistCompletion() {
  const { data: stats, isPending: statsPending, isError: statsError } =
    useSchoolStats();

  const totalStudents: SetupCompletion =
    !statsPending && !statsError && typeof stats?.totalStudents === "number"
      ? stats.totalStudents
      : null;
  const totalClasses: SetupCompletion =
    !statsPending && !statsError && typeof stats?.totalClasses === "number"
      ? stats.totalClasses
      : null;

  const feeStructures = useFeeStructures();
  const academicYears = useAcademicYearsDirect();
  // GET /staff?isTeachingStaff=true: at least one teaching staff member proves
  // a teacher exists (staff.controller.ts parses the filter; the service
  // scopes the query to staff with subject assignments).
  const teachers = useStaffPage({ isTeachingStaff: true, limit: 1 });

  const mpesa = useIntegrationConfigured("mpesa-settings", fetchMpesaSettings);
  const sms = useIntegrationConfigured("sms-settings", fetchSmsSettings);
  const whatsapp = useIntegrationConfigured("whatsapp-settings", fetchWhatsappSettings);

  // Done once ANY tenant-scoped integration the platform ships is configured;
  // `null` while any of the three is still settling or errored.
  const integrationQueries = [mpesa, sms, whatsapp];
  const anyIntegrationConfigured: SetupCompletion = integrationQueries.some(
    (q) => q.isPending || q.isError,
  )
    ? null
    : integrationQueries.some((q) => {
        const row = q.data as { is_configured?: boolean | null } | null;
        return row != null && !!row.is_configured;
      });

  const determine = (id: string): SetupCompletion => {
    switch (id) {
      case "add_class":
        return totalClasses;
      case "invite_teacher":
        // 1 staff row with the isTeachingStaff filter proves at least one
        // TEACHER exists; the count comes from authoritative pagination meta.
        return teachers.isPending || teachers.isError
          ? null
          : teachers.data?.meta?.total ?? 0;
      case "add_students":
        return totalStudents;
      case "setup_fees":
        return feeStructures.isPending || feeStructures.isError
          ? null
          : feeStructures.data?.length ?? 0;
      case "academic_year":
        return academicYears.isPending || academicYears.isError
          ? null
          : academicYears.data?.length ?? 0;
      case "integrations":
        return anyIntegrationConfigured;
      default:
        return null;
    }
  };

  return { determine };
}
