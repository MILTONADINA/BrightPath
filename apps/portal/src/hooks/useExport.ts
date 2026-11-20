import { toast } from "sonner";
import { backendApi } from "@/lib/backend-api";
import { downloadDayLabel } from "@/lib/utils/download";
import { useAuth } from "@/contexts/AuthContext";
import { neutralizeSpreadsheetValue } from "@/lib/spreadsheet-safe";
import { routeStudentExportToServerJob } from "@/lib/cohort-exports/student-export-route";
import {
  clientExportSourceFor,
  routeClientExportToServerJob,
} from "@/lib/cohort-exports/client-export-gate";
import { cohortExportsBuildEnabled } from "@/lib/cohort-exports/flag";

export interface ExportData {
  [key: string]:
    | string
    | number
    | boolean
    | null
    | undefined
    | Date
    | Record<string, unknown>
    | unknown[];
}

/**
 * Hook for exporting data via backend API
 * Uses the backend export endpoints for production-ready exports
 */
export function useExport() {
  const { profile } = useAuth();

  const exportStudents = async (format: 'csv' | 'excel' | 'pdf') => {
    // FR-008: with the cohort-export flag ON the student export is a server job
    // (request dialog), never a synchronous or client-built file. OFF: unchanged and
    // synchronous (the gate is checked before any await or request).
    if (cohortExportsBuildEnabled() && (await routeStudentExportToServerJob())) return;
    if (!profile?.tenant_id) {
      toast.error("No tenant ID available");
      return;
    }

    try {
      const response = await backendApi.get(
        `/export/students/${format}?tenantId=${profile.tenant_id}`,
        {
          responseType: 'blob',
        }
      );

      // Create download link
      const blob = new Blob([response.data]);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `students-${Date.now()}.${format === 'excel' ? 'xlsx' : format}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast.success("Export successful");
    } catch (error: unknown) {
      const err = error as { message?: string };
      toast.error(`Export failed: ${err.message}`);
      throw error;
    }
  };

  const exportGrades = async (
    format: 'csv' | 'excel' | 'pdf',
    studentId?: string,
    termId?: string
  ) => {
    try {
      const params = new URLSearchParams();
      if (studentId) params.append('studentId', studentId);
      if (termId) params.append('termId', termId);

      const response = await backendApi.get(
        `/export/grades/${format}?${params.toString()}`,
        {
          responseType: 'blob',
        }
      );

      // Create download link
      const blob = new Blob([response.data]);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `grades-${Date.now()}.${format === 'excel' ? 'xlsx' : format}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast.success("Export successful");
    } catch (error: unknown) {
      const err = error as { message?: string };
      toast.error(`Export failed: ${err.message}`);
      throw error;
    }
  };

  // Legacy client-side export functions (for simple data exports)
  const exportToCSV = async (
    data: Record<string, unknown>[],
    filename: string
  ) => {
    // FR-008: loaded rows are never exported client-side once the cohort-export flag
    // is ON (any filename): the student roster opens the server-job request, every
    // other source is refused because no server purpose exists for it.
    if (
      cohortExportsBuildEnabled() &&
      (await routeClientExportToServerJob(clientExportSourceFor(filename)))
    ) {
      return;
    }
    if (!data.length) {
      toast.error("No data to export");
      return;
    }

    const headers = Object.keys(data[0]);
    const csvContent = [
      headers.join(","),
      ...data.map((row) =>
        headers
          .map((header) => {
            const cell = neutralizeSpreadsheetValue(row[header]);
            const cellStr = String(cell ?? "");
            return cellStr.includes(",") || cellStr.includes('"')
              ? `"${cellStr.replace(/"/g, '""')}"`
              : cellStr;
          })
          .join(",")
      ),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);

    link.setAttribute("href", url);
    link.setAttribute(
      "download",
      `${filename}_${downloadDayLabel()}.csv`
    );
    link.style.visibility = "hidden";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast.success("Export successful");
  };

  const exportToJSON = (
    data: Record<string, unknown>[],
    filename: string,
  ): void | Promise<void> => {
    // FR-008: same gate as exportToCSV. OFF stays synchronous and unchanged.
    if (cohortExportsBuildEnabled()) {
      return routeClientExportToServerJob(clientExportSourceFor(filename)).then(
        (routed) => {
          if (!routed) buildJsonFile(data, filename);
        },
      );
    }
    buildJsonFile(data, filename);
  };

  const buildJsonFile = (data: Record<string, unknown>[], filename: string) => {
    if (!data.length) {
      toast.error("No data to export");
      return;
    }

    const jsonContent = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonContent], { type: "application/json" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);

    link.setAttribute("href", url);
    link.setAttribute(
      "download",
      `${filename}_${downloadDayLabel()}.json`
    );
    link.style.visibility = "hidden";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast.success("Export successful");
  };

  return {
    exportStudents,
    exportGrades,
    exportToCSV,
    exportToJSON,
  };
}
