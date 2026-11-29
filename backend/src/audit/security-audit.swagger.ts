import { AuditExportSnapshotView } from './dto/security-audit-response.dto';

/** Swagger decorator arguments of SecurityAuditController. */
export const EXPORT_FORBIDDEN = {
  status: 403,
  description: 'AUDIT.EXPORT.NOT_AUTHORIZED (identity-opaque)',
};
export const CREATE_OP = {
  summary: 'Create an audit evidence snapshot (captures the upper sequence)',
};
export const CREATE_CREATED = {
  status: 201,
  type: AuditExportSnapshotView,
  description: 'Snapshot created or replayed for the same intent',
};
export const CREATE_NOT_FOUND = {
  status: 404,
  description: 'AUDIT.EXPORT.NOT_FOUND: scope not held',
};
export const CREATE_CONFLICT = {
  status: 409,
  description: 'AUDIT.INTENT.CONFLICT',
};
export const CREATE_UNAVAILABLE = {
  status: 503,
  description: 'AUDIT.CHECKPOINT.UNAVAILABLE',
};
export const GET_OP = { summary: 'Snapshot status, completeness and manifest' };
export const GET_OK = {
  status: 200,
  type: AuditExportSnapshotView,
  description: 'Snapshot (completeness PARTIAL is not an error)',
};
export const GET_NOT_FOUND = {
  status: 404,
  description: 'AUDIT.EXPORT.NOT_FOUND',
};
export const DOWNLOAD_OP = {
  summary: 'Stream the redacted NDJSON artifact (receipt committed first)',
};
export const DOWNLOAD_OK = {
  status: 200,
  // The StreamableFile body (security-audit-routes.helper.ts): NDJSON bytes.
  schema: { type: 'string', format: 'binary' },
  description: 'Manifest line, fact lines, end line',
};
export const DOWNLOAD_BREAK = {
  status: 409,
  description: 'AUDIT.INTEGRITY.BREAK (sequence and class, no payload)',
};
export const DOWNLOAD_EXPIRED = {
  status: 410,
  description: 'AUDIT.SNAPSHOT.EXPIRED',
};
export const DOWNLOAD_LIMIT = {
  status: 429,
  description: 'AUDIT.EXPORT.LIMIT_REACHED',
};
export const ID_PARAM = { name: 'id', format: 'uuid' };
