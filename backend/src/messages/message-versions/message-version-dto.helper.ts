import type { MessageVersionRow } from './message-version-snapshot.helper';
import type { DurableProcessMessageVersionDto } from './dto/message-versions.dto';

/** Moved unchanged from message-versions.service.ts (re-exported there). */
function attachmentCount(value: unknown): number {
  if (Array.isArray(value)) return value.length;
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    if (Array.isArray(record['files']))
      return (record['files'] as unknown[]).length;
    return record['url'] || record['file_id'] || record['path'] ? 1 : 0;
  }
  return 0;
}

export function toMessageVersionDto(
  row: MessageVersionRow,
  replayed: boolean,
): DurableProcessMessageVersionDto {
  return {
    message_id: row.message_id,
    version: row.version_no,
    kind: row.kind,
    content: row.content,
    attachments_retained: attachmentCount(row.attachments),
    audience_size: row.audience_user_ids.length,
    editor_id: row.editor_id,
    replayed,
    created_at: row.created_at.toISOString(),
  };
}
