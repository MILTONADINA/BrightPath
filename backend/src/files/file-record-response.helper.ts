import { FileResponseDto, FileCategory } from './dto';
import { FileIngestState } from './file-ingest-state';

/** Row shape from the file_records table used to build the response DTO. */
export interface FileRecord {
  id: string;
  tenant_id: string;
  path: string;
  file_name: string;
  mime_type: string;
  size_bytes: bigint | number;
  category: string | null;
  url: string | null;
  entity_type: string | null;
  entity_id: string | null;
  uploaded_by: string | null;
  created_at: Date;
  deleted_at: Date | null;
  ingest_state: string;
}

/**
 * Project a file_records row into the public DTO. `signedUrl` is passed only
 * by the guarded read after both the relationship and the USABLE gate pass;
 * this projection never mints one and never invents a state.
 */
export function toFileResponse(
  record: FileRecord,
  signedUrl?: string,
): FileResponseDto {
  return {
    id: record.id,
    tenantId: record.tenant_id,
    path: record.path,
    filename: record.file_name,
    mimeType: record.mime_type,
    fileSize: Number(record.size_bytes),
    category: (record.category ?? FileCategory.DOCUMENT) as FileCategory,
    url: record.url ?? '',
    ingestState: record.ingest_state as FileIngestState,
    signedUrl,
    entityType: record.entity_type ?? undefined,
    entityId: record.entity_id ?? undefined,
    uploadedBy: record.uploaded_by ?? '',
    createdAt: record.created_at.toISOString(),
    deletedAt: record.deleted_at?.toISOString() ?? null,
  };
}
