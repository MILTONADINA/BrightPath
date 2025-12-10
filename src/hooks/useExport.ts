import { toast } from "sonner";
import {
  checkRateLimit,
  recordUsage,
} from "@/lib/rate-limiting/rateLimitService";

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

export function useExport() {
  const exportToCSV = async (
    data: Record<string, unknown>[],
    filename: string
  ) => {
    if (!data.length) {
      toast.error("No data to export");
      return;
    }

    // Check rate limit
    const rateLimit = await checkRateLimit("export", 1);
    if (!rateLimit.allowed) {
      toast.error(rateLimit.message || "Export rate limit exceeded");
      return;
    }

    const headers = Object.keys(data[0]);
    const csvContent = [
      headers.join(","),
      ...data.map((row) =>
        headers
          .map((header) => {
            const cell = row[header];
            // Escape quotes and wrap in quotes if contains comma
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
      `${filename}_${new Date().toISOString().split("T")[0]}.csv`
    );
    link.style.visibility = "hidden";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // Record usage
    await recordUsage("export", 1);

    toast.success("Export successful");
  };

  const exportToJSON = (data: Record<string, unknown>[], filename: string) => {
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
      `${filename}_${new Date().toISOString().split("T")[0]}.json`
    );
    link.style.visibility = "hidden";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast.success("Export successful");
  };

  return { exportToCSV, exportToJSON };
}
