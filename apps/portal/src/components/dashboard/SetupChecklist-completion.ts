/**
 * SetupChecklist completion derivation.
 *
 * Every item's done-state is computed from the same endpoints the admin
 * dashboard and its linked pages already read. `null` means "cannot be
 * determined from any existing endpoint" (loading, error, or no backend
 * route): the item must render unchecked, stay disabled, and never count
 * toward the "N of M completed" progress — a flag no one sets must not be
 * able to claim a task is done.
 *
 * Fetching uses `useEffect` + state (not React Query) so each item's state is
 * observable from the point the promise settles; the dashboard's own
 * `useSchoolStats` query supplies the counts it already loads.
 */
import { useEffect, useState } from "react";
import { useSchoolStats } from "@/hooks/useSchoolStats";
import { fetchFeeStructures, fetchAcademicYears } from "@/lib/api/financial";
import {
  fetchMpesaSettings,
  fetchSmsSettings,
  fetchWhatsappSettings,
} from "@/lib/api/settings";

function toDeterminable(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** True once at least `atLeast` entities exist; `null` = not yet known. */
export function isSetupDone(
  value: number | boolean | null,
  atLeast = 1,
): boolean {
  if (value === null) return false;
  return typeof value === "boolean" ? value : value >= atLeast;
}

type CountState = { status: "loading" } | { status: "ok"; count: number } | { status: "error" };

function useEntityCount(
  key: string,
  fetcher: () => Promise<unknown[]>,
): CountState {
  const [state, setState] = useState<CountState>({ status: "loading" });
  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    void fetcher()
      .then((rows) => {
        if (!cancelled) setState({ status: "ok", count: Array.isArray(rows) ? rows.length : 0 });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
    // `key` pins the fetch identity; the fetcher is stable per module import.
  }, [key, fetcher]);
  return state;
}

type BoolState = { status: "loading" } | { status: "ok"; configured: boolean } | { status: "error" };

function useIntegrationConfigured(
  key: string,
  fetcher: () => Promise<{ is_configured?: boolean | null } | null>,
): BoolState {
  const [state, setState] = useState<BoolState>({ status: "loading" });
  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    void fetcher()
      .then((settings) => {
        if (!cancelled) setState({ status: "ok", configured: !!settings?.is_configured });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
    // `key` pins the fetch identity; the fetcher is stable per module import.
  }, [key, fetcher]);
  return state;
}

/**
 * Live per-item completion for the dashboard checklist.
 *
 * - add_class / add_students / invite_teacher: /analytics/dashboard/stats
 *   (the exact data the dashboard tiles render, via `useSchoolStats`).
 * - setup_fees: GET /finance/fee-structures — done once at least one
 *   structure exists.
 * - academic_year: GET /academic/years — done once at least one year exists.
 * - integrations: done once M-Pesa, SMS, or WhatsApp is configured.
 *
 * `null` per item = undeterminable from existing endpoints (loading/error/
 * no route). The caller renders such items unchecked with a disabled box and
 * excludes them from the completed/total count.
 */
export function useSetupChecklistCompletion() {
  const { data: stats } = useSchoolStats();
  const totalStudents = toDeterminable(stats?.totalStudents);
  const totalClasses = toDeterminable(stats?.totalClasses);
  const totalStaff = toDeterminable(stats?.totalStaff);

  const feeStructures = useEntityCount("setup-checklist/fee-structures", fetchFeeStructures);
  const academicYears = useEntityCount("setup-checklist/academic-years", fetchAcademicYears);
  const mpesa = useIntegrationConfigured("setup-checklist/mpesa", fetchMpesaSettings);
  const sms = useIntegrationConfigured("setup-checklist/sms", fetchSmsSettings);
  const whatsapp = useIntegrationConfigured("setup-checklist/whatsapp", fetchWhatsappSettings);

  // Done once ANY tenant-scoped integration the platform ships is configured;
  // `null` while any of the three is still settling or errored.
  const integrationStates = [mpesa, sms, whatsapp];
  const anyIntegrationConfigured: boolean | null = integrationStates.some(
    (s) => s.status === "loading" || s.status === "error",
  )
    ? null
    : integrationStates.some((s) => s.status === "ok" && s.configured);

  const determine = (id: string): number | boolean | null => {
    switch (id) {
      case "add_class":
        return totalClasses;
      case "invite_teacher":
        return totalStaff;
      case "add_students":
        return totalStudents;
      case "setup_fees":
        return feeStructures.status === "ok" ? feeStructures.count : null;
      case "academic_year":
        return academicYears.status === "ok" ? academicYears.count : null;
      case "integrations":
        return anyIntegrationConfigured;
      default:
        return null;
    }
  };

  return { determine };
}
