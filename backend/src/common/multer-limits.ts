/**
 * Shared Multer upload limits for EVERY FileInterceptor site.
 *
 * SECURITY (DoS): without a `fileSize` limit, Multer's default MemoryStorage
 * buffers the ENTIRE multipart body into memory before any service-level size
 * check can run — a multi-GB body balloons RSS and OOM-crashes the instance for
 * all tenants (the per-request 50MB service guard runs too late, after the body
 * is already buffered). Passing these limits makes Multer ABORT the stream once
 * the file exceeds the ceiling, so nothing larger than the budget is ever held
 * in memory. `files: 1` rejects multi-file floods on single-file endpoints.
 *
 * A LIMIT_FILE_SIZE overflow surfaces as a Multer error, which
 * HttpExceptionFilter maps to a clean 413 Payload Too Large (not a 500).
 */
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

export const MULTER_UPLOAD_LIMITS = {
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
};
