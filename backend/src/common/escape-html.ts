/**
 * HTML-escape a string for safe interpolation into email/HTML bodies.
 * Neutralizes the five characters that let attacker-controlled values break
 * out of text into markup (stored/reflected HTML & link injection).
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
