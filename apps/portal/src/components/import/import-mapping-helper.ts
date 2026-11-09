/** Pure import-contract helpers shared by the wizard and its behavioral tests. */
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
  const mapping: Record<string, string> = {};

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
      mapping[match] = header;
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
    const mapped: Record<string, unknown> = { _rowNumber: sourceRow };
    Object.entries(mapping).forEach(([field, headerName]) => {
      mapped[field] = row[headerName];
    });
    return [mapped];
  });
}
