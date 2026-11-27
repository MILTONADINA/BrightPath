/**
 * Builder-side view of a platform custom report.
 *
 * The wire contract (`ReportDefinition` in lib/api/platform) stores the data
 * source as `query_type` and every builder detail inside `parameters`. The
 * builder page edits the flat shape below; these helpers are the only
 * translation between the two so neither side invents fields.
 */
import type { ReportDefinition } from "@/hooks/usePlatform";

export interface ReportFilter {
  column: string;
  operator: string;
  value: unknown;
}

export interface BuilderReport {
  id: string;
  name: string;
  description: string;
  data_source: string;
  columns: string[];
  filters: ReportFilter[];
  sort_by?: string;
  sort_order?: "asc" | "desc";
  created_at: string;
  updated_at?: string;
  last_run_at?: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const asString = (value: unknown): string | undefined =>
  typeof value === "string" ? value : undefined;

function readFilters(value: unknown): ReportFilter[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord).map((f) => ({
    column: asString(f.column) ?? "",
    operator: asString(f.operator) ?? "eq",
    value: f.value,
  }));
}

export function fromReportDefinition(def: ReportDefinition): BuilderReport {
  const p = def.parameters ?? {};
  const sortOrder = p.sort_order;
  return {
    id: def.id,
    name: def.name,
    description: def.description ?? "",
    data_source: def.query_type,
    columns: Array.isArray(p.columns) ? p.columns.filter((c): c is string => typeof c === "string") : [],
    filters: readFilters(p.filters),
    sort_by: asString(p.sort_by),
    sort_order: sortOrder === "asc" || sortOrder === "desc" ? sortOrder : undefined,
    created_at: def.created_at,
    updated_at: def.updated_at,
    last_run_at: asString(p.last_run_at),
  };
}

/** The run-time parameters sent to POST /platform/custom-reports/:id/run. */
export function toRunParameters(report: BuilderReport): Record<string, unknown> {
  return {
    data_source: report.data_source,
    columns: report.columns,
    filters: report.filters,
    sort_by: report.sort_by,
    sort_order: report.sort_order,
  };
}

export function toReportDefinition(report: BuilderReport): ReportDefinition {
  return {
    id: report.id,
    name: report.name,
    description: report.description,
    query_type: report.data_source,
    parameters: { ...toRunParameters(report), last_run_at: report.last_run_at },
    created_at: report.created_at,
    updated_at: report.updated_at ?? new Date().toISOString(),
  };
}
