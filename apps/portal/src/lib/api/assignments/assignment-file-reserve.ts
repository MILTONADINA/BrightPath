import { transferDurableUploadBytes } from '@/components/files/durable-upload/durableFileUploadApi';
import { backendApi } from '../backendApi';
import { AssignmentClientError } from './core';

export interface FileUploadResult {
  id: string;
  url: string;
  fileName: string;
  fileSize: number;
}

interface ReservationResponse {
  reservationId: string;
  uploadUrl: string;
  expiresAt: string;
}

interface ConfirmedFile {
  id: string;
}

/**
 * FR-003: POST /files/reservations, PUT bytes only to the issued capability,
 * then POST /files/reservations/:id/confirm. The capability URL is not returned.
 * Legacy multipart /assignments/:id/files is refused by the backend.
 */
export async function uploadFileToStorage(
  file: File,
  entityType: 'assignment' | 'submission',
  _entityId: string,
  organizationId: string,
): Promise<FileUploadResult> {
  if (entityType !== 'assignment' && entityType !== 'submission') {
    throw new AssignmentClientError('VALIDATION.FIELD_INVALID', 'Unknown file owner.');
  }
  if (!organizationId) {
    throw new AssignmentClientError('VALIDATION.FIELD_INVALID', 'A school is required to upload a file.');
  }
  if (file.size < 1) {
    throw new AssignmentClientError('VALIDATION.FIELD_INVALID', 'The file is empty.');
  }
  const mime = file.type || 'application/octet-stream';
  // FR-016 durable contract: each mutation carries a stable intent_id; confirm
  // also sends it as the Idempotency-Key.
  const { data: reserved } = await backendApi.post<ReservationResponse>('/files/reservations', {
    organization_id: organizationId,
    category: 'assignment',
    file_name: file.name,
    mime_type: mime,
    size_bytes: file.size,
    intent_id: crypto.randomUUID(),
  });
  await transferDurableUploadBytes(
    { url: reserved.uploadUrl, expires_at: reserved.expiresAt },
    file,
    mime,
  );
  const confirmIntent = crypto.randomUUID();
  const { data: confirmed } = await backendApi.post<ConfirmedFile>(
    `/files/reservations/${encodeURIComponent(reserved.reservationId)}/confirm`,
    { organization_id: organizationId, intent_id: confirmIntent },
    { headers: { 'Idempotency-Key': confirmIntent } },
  );
  return { id: confirmed.id, url: '', fileName: file.name, fileSize: file.size };
}
