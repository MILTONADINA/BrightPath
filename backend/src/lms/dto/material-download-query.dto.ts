/**
 * Query for GET /lms/materials/:id/download. Intentionally declares NO fields:
 * the signed object key is always the material's server-stored file_url, so a
 * client-supplied storage path (e.g. `?filePath=`) is not an accepted input.
 * The global ValidationPipe (whitelist + forbidNonWhitelisted) rejects any
 * query key with 400 before the handler runs.
 *
 * INV-CONTRACT-011: accepts no keys.
 */
export class MaterialDownloadQueryDto {}
