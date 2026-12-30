import { RECORD_BOUNDARY_PAGE_MAX } from '../record-boundary-common.helper';
import type { RecordBoundariesMessageInboxItemDto } from './dto/record-boundaries-messages-response.dto';
import type { RecordBoundariesMessagePageQueryDto } from './dto/record-boundaries-messages-query.dto';

const DEFAULT_PAGE = 25;

/** Page size: default 25, never above 100. */
export const messagePageSize = (q: RecordBoundariesMessagePageQueryDto) =>
  Math.min(q.limit ?? DEFAULT_PAGE, RECORD_BOUNDARY_PAGE_MAX);

export const INBOX_SELECT = {
  id: true,
  dispatched_at: true,
  read_state: true,
  read_at: true,
  message_audience_snapshots: {
    select: {
      id: true,
      tenant_id: true,
      organization_id: true,
      kind: true,
      sender_user_id: true,
      target_class_id: true,
      body: true,
      attachment_file_ids: true,
    },
  },
} as const;

export interface InboxRow {
  id: string;
  dispatched_at: Date | null;
  read_state: string;
  read_at: Date | null;
  message_audience_snapshots: {
    id: string;
    tenant_id: string;
    organization_id: string;
    kind: string;
    sender_user_id: string;
    target_class_id: string | null;
    body: string;
    attachment_file_ids: string[];
  };
}

/** Wraps a row for read-time revalidation of its snapshot. */
export const withSnapshot = (row: InboxRow) => ({
  row,
  snapshot: row.message_audience_snapshots,
});

/** Inbox projection: content plus the caller's own read state, nothing else. */
export function toInboxItem(
  row: InboxRow,
): RecordBoundariesMessageInboxItemDto {
  const snapshot = row.message_audience_snapshots;
  return {
    operation_id: row.id,
    message_id: snapshot.id,
    kind: snapshot.kind,
    sender_user_id: snapshot.sender_user_id,
    class_id: snapshot.target_class_id ?? null,
    body: snapshot.body,
    attachment_file_ids: snapshot.attachment_file_ids,
    dispatched_at: (row.dispatched_at as Date).toISOString(),
    read_state: row.read_state,
    read_at: row.read_at ? row.read_at.toISOString() : null,
  };
}
