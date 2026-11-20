/**
 * Download Utility
 * Provides helper functions for file downloads
 */

/**
 * Trigger a file download in the browser
 *
 * @param url - The URL of the file to download (can be blob URL or data URL)
 * @param filename - The name to save the file as
 *
 * @example
 * // Download from blob URL
 * const blobUrl = URL.createObjectURL(blob);
 * downloadFile(blobUrl, 'report.pdf');
 * URL.revokeObjectURL(blobUrl);
 *
 * @example
 * // Download from data URL
 * const dataUrl = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csvContent);
 * downloadFile(dataUrl, 'data.csv');
 */
export function downloadFile(url: string, filename: string): void {
  const downloadLink = document.createElement("a");
  downloadLink.href = url;
  downloadLink.download = filename;
  document.body.appendChild(downloadLink);
  downloadLink.click();
  document.body.removeChild(downloadLink);
}

/**
 * Download a Blob as a file
 *
 * @param blob - The Blob to download
 * @param filename - The name to save the file as
 *
 * @example
 * const blob = new Blob([jsonContent], { type: 'application/json' });
 * downloadBlob(blob, 'config.json');
 */
/**
 * The day part of a DOWNLOAD FILENAME (INV-TIME-001).
 *
 * A filename label is not a school day, a due day or a reporting day: it only
 * has to be stable and readable on the user's disk, and it is never compared,
 * bucketed or sent to the server. Keeping the single allowed derivation of a
 * day from the current clock here lets the invariant scan forbid every other
 * one — a real calendar day must come from tenantToday(locale.timezone).
 */
export function downloadDayLabel(instant: Date = new Date()): string {
  return instant.toISOString().slice(0, 10); // justified: download filename label, not a calendar day
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  downloadFile(url, filename);
  URL.revokeObjectURL(url);
}

/**
 * Download text content as a file
 *
 * @param content - The text content to download
 * @param filename - The name to save the file as
 * @param mimeType - The MIME type of the content (default: 'text/plain')
 *
 * @example
 * downloadText('Hello, World!', 'hello.txt');
 * downloadText(csvData, 'data.csv', 'text/csv');
 */
export function downloadText(
  content: string,
  filename: string,
  mimeType: string = "text/plain"
): void {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  downloadBlob(blob, filename);
}

/**
 * Download JSON data as a file
 *
 * @param data - The data to serialize as JSON
 * @param filename - The name to save the file as
 * @param pretty - Whether to format the JSON with indentation (default: true)
 *
 * @example
 * downloadJSON({ name: 'John', age: 30 }, 'user.json');
 */
export function downloadJSON(
  data: unknown,
  filename: string,
  pretty: boolean = true
): void {
  const json = pretty ? JSON.stringify(data, null, 2) : JSON.stringify(data);
  downloadText(json, filename, "application/json");
}
