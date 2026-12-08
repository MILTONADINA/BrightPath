/** Pure import-contract helpers shared by the wizard and its behavioral tests. */
import type { ImportResult } from "./ImportWizard.types";

export function normalizeImportHeader(header: string): string {
  return header
    .toLowerCase()
    .trim()
    .replace(/\W+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function detectImportMapping(
  headers: string[],
  requiredFields: string[],
  optionalFields: string[],
  fieldAliases: Record<string, string[]>,
): Record<string, string> {
  const knownFields = new Set([...requiredFields, ...optionalFields]);
  let mapping: Record<string, string> = {};

  for (const header of headers) {
    const normalized = normalizeImportHeader(header);
    let match: string | undefined = knownFields.has(normalized)
      ? normalized
      : undefined;
    if (!match) {
      match = Object.entries(fieldAliases).find(([, aliases]) =>
        aliases.some((alias) => normalizeImportHeader(alias) === normalized)
      )?.[0];
    }
    if (match && !mapping[match] && !Object.values(mapping).includes(header)) {
      mapping = { ...mapping, [match]: header };
    }
  }
  return mapping;
}

export function skippedCanonicalOptionalFields(
  headers: string[],
  optionalFields: string[],
  mapping: Record<string, string>,
): string[] {
  return optionalFields.filter((field) =>
    headers.some((header) => normalizeImportHeader(header) === field) &&
    !mapping[field]
  );
}

export function mapValidImportRows(
  rows: Record<string, unknown>[],
  mapping: Record<string, string>,
  invalidSourceRows: Set<number>,
): Record<string, unknown>[] {
  return rows.flatMap((row, index) => {
    const sourceRow = index + 2;
    if (invalidSourceRows.has(sourceRow)) return [];
    const mapped: Record<string, unknown> = {
      _rowNumber: sourceRow,
      ...Object.fromEntries(
        Object.entries(mapping).map(([field, headerName]) => [field, row[headerName]])
      ),
    };
    return [mapped];
  });
}

type ImportRowError = NonNullable<ImportResult["errors"]>[number];

/** Narrow an importer's untyped row error to the shape the result step renders. */
export function toImportRowError(value: unknown): ImportRowError {
  if (!value || typeof value !== "object") return { error: String(value) };
  const row = value as Record<string, unknown>;
  return {
    row: typeof row.row === "number" ? row.row : undefined,
    error: typeof row.error === "string" ? row.error : undefined,
    errors: Array.isArray(row.errors)
      ? row.errors.filter((e): e is string => typeof e === "string")
      : undefined,
    data: row.data,
  };
}
