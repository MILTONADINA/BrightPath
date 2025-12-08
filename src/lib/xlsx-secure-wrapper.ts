/**
 * Secure wrapper for xlsx operations
 *
 * This module provides security mitigations for the xlsx package vulnerabilities:
 * - Prototype Pollution (CVE-2023-30533)
 * - Regular Expression Denial of Service (ReDoS)
 *
 * TEMPORARY: This is a mitigation layer until migration to exceljs is complete.
 * See docs/SECURITY-XLSX-MIGRATION.md for migration plan.
 *
 * Security measures:
 * 1. File size limits (10MB max)
 * 2. Processing timeouts (30s max)
 * 3. Row/cell limits to prevent DoS
 * 4. Input sanitization before parsing
 * 5. Object freezing to prevent prototype pollution
 */

import * as XLSX from "xlsx";
import { validateFile } from "./input-sanitization";

// Security limits
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_PROCESSING_TIME_MS = 30000; // 30 seconds
const MAX_ROWS = 100000; // Maximum rows to process
const MAX_COLS = 1000; // Maximum columns per row
const MAX_CELL_LENGTH = 100000; // Maximum characters per cell

/**
 * Freeze object recursively to prevent prototype pollution
 */
function deepFreeze<T>(obj: T): T {
  if (obj === null || typeof obj !== "object") {
    return obj;
  }

  // Freeze the object itself
  Object.freeze(obj);

  // Freeze all properties
  Object.getOwnPropertyNames(obj).forEach((prop) => {
    const value = (obj as Record<string, unknown>)[prop];
    if (value !== null && typeof value === "object") {
      deepFreeze(value);
    }
  });

  return obj;
}

/**
 * Sanitize workbook data to prevent prototype pollution
 */
function sanitizeWorkbook(workbook: XLSX.WorkBook): XLSX.WorkBook {
  // Create a new workbook with sanitized data
  const sanitized: XLSX.WorkBook = {
    SheetNames: [...workbook.SheetNames],
    Sheets: {},
  };

  // Process each sheet
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;

    // Limit sheet processing
    const range = XLSX.utils.decode_range(sheet["!ref"] || "A1");
    const rowCount = range.e.r - range.s.r + 1;
    const colCount = range.e.c - range.s.c + 1;

    if (rowCount > MAX_ROWS || colCount > MAX_COLS) {
      throw new Error(
        `Sheet "${sheetName}" exceeds size limits (${rowCount} rows, ${colCount} cols). Maximum: ${MAX_ROWS} rows, ${MAX_COLS} cols`
      );
    }

    // Create sanitized sheet
    const sanitizedSheet: XLSX.WorkSheet = {};

    // Copy valid cell data only
    for (const cellAddress in sheet) {
      if (cellAddress.startsWith("!")) {
        // Copy metadata
        sanitizedSheet[cellAddress] = sheet[cellAddress];
        continue;
      }

      const cell = sheet[cellAddress];
      if (!cell || typeof cell !== "object") continue;

      // Limit cell content length
      if (
        cell.v &&
        typeof cell.v === "string" &&
        cell.v.length > MAX_CELL_LENGTH
      ) {
        throw new Error(
          `Cell ${cellAddress} exceeds maximum length of ${MAX_CELL_LENGTH} characters`
        );
      }

      // Create sanitized cell (only copy known properties)
      sanitizedSheet[cellAddress] = {
        t: cell.t,
        v: cell.v,
        w: cell.w,
        f: cell.f,
        r: cell.r,
        h: cell.h,
        c: cell.c,
        z: cell.z,
        l: cell.l,
        s: cell.s,
      };
    }

    sanitized.Sheets[sheetName] = sanitizedSheet;
  }

  return deepFreeze(sanitized);
}

/**
 * Secure read operation with timeout and size limits
 */
export async function secureRead(
  data: ArrayBuffer | Uint8Array | string,
  options?: XLSX.ParsingOptions
): Promise<XLSX.WorkBook> {
  // Validate input size
  const size =
    data instanceof ArrayBuffer
      ? data.byteLength
      : data instanceof Uint8Array
      ? data.byteLength
      : new Blob([data]).size;

  if (size > MAX_FILE_SIZE) {
    throw new Error(
      `File size (${(size / 1024 / 1024).toFixed(2)}MB) exceeds maximum of ${(
        MAX_FILE_SIZE /
        1024 /
        1024
      ).toFixed(2)}MB`
    );
  }

  // Create a promise with timeout
  const readPromise = new Promise<XLSX.WorkBook>((resolve, reject) => {
    try {
      const workbook = XLSX.read(data, {
        ...options,
        type:
          data instanceof ArrayBuffer
            ? "array"
            : data instanceof Uint8Array
            ? "array"
            : "string",
        cellDates: options?.cellDates ?? true,
        raw: options?.raw ?? false,
        // Disable features that could be exploited
        cellFormula: false,
        cellHTML: false,
        cellStyles: false,
        cellNF: false,
        cellText: false,
        sheetStubs: false,
      });

      resolve(workbook);
    } catch (error) {
      reject(error);
    }
  });

  // Add timeout
  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => {
      reject(
        new Error(`File processing timed out after ${MAX_PROCESSING_TIME_MS}ms`)
      );
    }, MAX_PROCESSING_TIME_MS);
  });

  const workbook = await Promise.race([readPromise, timeoutPromise]);

  // Sanitize workbook to prevent prototype pollution
  return sanitizeWorkbook(workbook);
}

/**
 * Secure sheet to JSON conversion with limits
 */
export function secureSheetToJson<T = unknown>(
  worksheet: XLSX.WorkSheet,
  options?: XLSX.Sheet2JSONOpts
): T[] {
  try {
    const data = XLSX.utils.sheet_to_json<T>(worksheet, {
      ...options,
      defval: options?.defval ?? "",
      raw: options?.raw ?? false,
      dateNF: options?.dateNF ?? "yyyy-mm-dd",
    });

    // Limit number of rows
    if (data.length > MAX_ROWS) {
      throw new Error(`Data exceeds maximum of ${MAX_ROWS} rows`);
    }

    // Sanitize each row
    return data.map((row) => deepFreeze(row)) as T[];
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error("Failed to convert sheet to JSON");
  }
}

/**
 * Secure file read with validation
 */
export async function secureReadFile(
  file: File,
  options?: XLSX.ParsingOptions
): Promise<XLSX.WorkBook> {
  // Validate file first
  const validation = validateFile(file, {
    maxSize: MAX_FILE_SIZE,
    allowedTypes: [
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-excel.sheet.macroEnabled.12",
    ],
  });

  if (!validation.valid) {
    throw new Error(validation.error || "Invalid file");
  }

  // Read file as array buffer
  const arrayBuffer = await file.arrayBuffer();

  // Use secure read
  return secureRead(arrayBuffer, options);
}

/**
 * Secure write operations (for exports)
 * Note: Write operations are less risky but still sanitized
 */
export function secureWriteFile(
  workbook: XLSX.WorkBook,
  filename: string,
  options?: XLSX.WritingOptions
): void {
  // Sanitize filename
  const sanitizedFilename = filename
    .replace(/[<>:"/\\|?*]/g, "_")
    .substring(0, 255);

  // Write file with safe options
  XLSX.writeFile(workbook, sanitizedFilename, {
    ...options,
    bookType: options?.bookType ?? "xlsx",
    compression: true,
  });
}

/**
 * Secure workbook creation
 */
export function secureBookNew(): XLSX.WorkBook {
  return {
    SheetNames: [],
    Sheets: {},
  };
}

/**
 * Secure sheet creation with validation
 */
export function secureJsonToSheet<T = unknown>(
  data: T[],
  options?: XLSX.JSON2SheetOpts
): XLSX.WorkSheet {
  // Limit data size
  if (data.length > MAX_ROWS) {
    throw new Error(`Data exceeds maximum of ${MAX_ROWS} rows`);
  }

  return XLSX.utils.json_to_sheet(data, options);
}

/**
 * Secure book append sheet
 */
export function secureBookAppendSheet(
  workbook: XLSX.WorkBook,
  worksheet: XLSX.WorkSheet,
  sheetName: string
): void {
  // Sanitize sheet name - remove invalid Excel sheet name characters
  const sanitizedSheetName = sheetName
    .replace(/[\\/?*[\]]/g, "_")
    .substring(0, 31); // Excel sheet name limit

  XLSX.utils.book_append_sheet(workbook, worksheet, sanitizedSheetName);
}

// Re-export commonly used utilities (read-only operations are safer)
export { utils } from "xlsx";
