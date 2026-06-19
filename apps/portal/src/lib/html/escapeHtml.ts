/**
 * Escape a value for safe interpolation into HTML text or attribute content.
 *
 * Prevents stored/reflected XSS when user-controlled values (names, references,
 * descriptions, etc.) are interpolated into HTML strings that are later rendered
 * (e.g. via `new Blob([html], { type: "text/html" })` + `window.open`, or
 * `innerHTML`). Escapes the five HTML-significant characters: & < > " '.
 *
 * Numbers and dates formatted by our own code are safe and need not be escaped,
 * but ANY value originating from the database or user input MUST be passed
 * through this helper at the interpolation site.
 */
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
