/**
 * Neutralise a stored (user-controlled) Content-Type before it is persisted to
 * storage or served back.
 *
 * SECURITY (stored XSS): the `uploads` / `shared-resources` buckets are served
 * via public `getPublicUrl` links, so an object stored with a script-capable
 * Content-Type — text/html, image/svg+xml, xhtml, xml, or anything naming a
 * script MIME — renders INLINE on the Supabase storage origin when the returned
 * URL is opened, executing attacker script on our origin. Collapsing those to a
 * non-rendering `application/octet-stream` at upload time makes that impossible
 * regardless of bucket public/private state (a signed-URL fetch would still
 * serve the stored type). Shared by EVERY upload path (storage-files,
 * assignments, lms-materials, documents) so no ingestion route can regress.
 */
export function safeContentType(raw?: string): string {
  const type = (raw ?? '').split(';')[0].trim().toLowerCase();
  const DANGEROUS = new Set([
    'text/html',
    'application/xhtml+xml',
    'image/svg+xml',
    'application/xml',
    'text/xml',
    'application/xml-external-parsed-entity',
    'text/xsl',
  ]);
  if (
    !type ||
    DANGEROUS.has(type) ||
    /(script|javascript|ecmascript|html)/.test(type)
  ) {
    return 'application/octet-stream';
  }
  return type;
}
