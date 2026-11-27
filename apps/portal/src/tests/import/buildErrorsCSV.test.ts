import { describe, it, expect } from "vitest";
import { buildErrorsCSV } from "@/components/import/bulk-import/useImportWizard/helpers";
import type { ValidationResult } from "@/components/import/bulk-import/importTypes";

/**
 * Security regression — CSV formula injection (CWE-1236).
 *
 * The errors-only CSV is built from attacker-controlled import rows. Any cell
 * (including the synthetic _ERROR column) that begins with = + - @ must be
 * neutralized with a leading single quote so it is rendered as literal text
 * rather than executed as a formula when the admin opens the download.
 */
describe("buildErrorsCSV formula-injection neutralization", () => {
  const makeResult = (): ValidationResult => ({
    valid: false,
    totalRows: 1,
    validRows: 0,
    invalidRows: 1,
    // row 2 == first data row (header is row 1; index 0 + 2 = 2)
    errors: [{ row: 2, field: "full_name", message: "is required" }],
    duplicates: [],
    warnings: [],
    errorsTotal: 1,
    warningsTotal: 0,
    errorsTruncated: false,
    warningsTruncated: false,
  });

  it("prefixes dangerous data cells with a single quote", () => {
    const rows = [
      {
        full_name: "=HYPERLINK(\"http://evil.test\")",
        admission_number: "+1234567890",
        notes: "@cmd",
        clean: "Jane Doe",
      },
    ];

    const csv = buildErrorsCSV(makeResult(), rows);
    expect(csv).not.toBeNull();

    // Each dangerous leading char is escaped with a leading single quote,
    // wrapped in CSV quotes ("'=...").
    expect(csv).toContain("\"'=HYPERLINK");
    expect(csv).toContain("\"'+1234567890\"");
    expect(csv).toContain("\"'@cmd\"");
    // Benign value is left untouched (no spurious quote prefix).
    expect(csv).toContain("\"Jane Doe\"");
    expect(csv).not.toContain("\"'Jane Doe\"");
  });

  it("neutralizes a formula injected via the _ERROR column message", () => {
    const result: ValidationResult = {
      ...makeResult(),
      errors: [{ row: 2, field: "full_name", message: "=2+5+cmd|' /C calc'!A0" }],
    };
    const rows = [{ full_name: "John", admission_number: "STU1" }];

    const csv = buildErrorsCSV(result, rows);
    expect(csv).not.toBeNull();
    // The _ERROR cell starts with "full_name: =..." so it does NOT lead with a
    // dangerous char and is left as-is; but a leading-dangerous _ERROR value is
    // neutralized. Construct that case directly:
    const dangerousResult: ValidationResult = {
      ...makeResult(),
      errors: [{ row: 2, field: "=evil", message: "boom" }],
    };
    const csv2 = buildErrorsCSV(dangerousResult, rows);
    expect(csv2).toContain("\"'=evil: boom\"");
  });

  it("neutralizes a dangerous header key in the header row (CWE-1236)", () => {
    // Attacker-controlled spreadsheet column name leading with a formula char.
    const rows = [{ "=danger": "x", clean: "ok" }];

    const csv = buildErrorsCSV(makeResult(), rows);
    expect(csv).not.toBeNull();

    const headerRow = csv!.split("\n")[0];
    // Header key is neutralized (leading single quote) AND quote-escaped,
    // matching the value-row escaping.
    expect(headerRow).toContain("\"'=danger\"");
    // The raw, un-neutralized header must NOT appear.
    expect(headerRow).not.toContain(",=danger");
    expect(headerRow).not.toMatch(/^=danger/);
    // Synthetic + benign headers are still quote-wrapped.
    expect(headerRow).toContain("\"_ERROR\"");
    expect(headerRow).toContain("\"clean\"");
  });

  it("returns null when there are no errors", () => {
    const result: ValidationResult = {
      ...makeResult(),
      errors: [],
      invalidRows: 0,
      validRows: 1,
      valid: true,
    };
    expect(buildErrorsCSV(result, [{ full_name: "John" }])).toBeNull();
  });

  it("maps backend spreadsheet coordinates to the right rows regardless of diagnostic order", () => {
    const result: ValidationResult = {
      ...makeResult(),
      totalRows: 2,
      invalidRows: 2,
      errors: [
        { row: 3, field: "email", message: "duplicate second" },
        { row: 2, field: "email", message: "duplicate first" },
      ],
    };
    const csv = buildErrorsCSV(result, [
      { full_name: "First Row", email: "same@example.test" },
      { full_name: "Second Row", email: "same@example.test" },
    ]);

    const lines = csv!.split("\n");
    expect(lines[1]).toContain("email: duplicate first");
    expect(lines[1]).toContain("First Row");
    expect(lines[2]).toContain("email: duplicate second");
    expect(lines[2]).toContain("Second Row");
  });
});
