import { backendApi } from '@/lib/api/backend-api-client';

export interface TranscriptQueueItem {
  id: string;
  student_name: string;
  request_type: string | null;
  purpose: string | null;
  status: string;
  created_at: string | null;
}

export interface TranscriptQueuePage {
  items: TranscriptQueueItem[];
  next_cursor: string | null;
}

export async function fetchTranscriptRequestPage(
  own: boolean,
  cursor?: string
): Promise<TranscriptQueuePage> {
  const { data } = await backendApi.get<TranscriptQueuePage>(
    own ? '/grades/my-transcript-requests' : '/grades/transcript-request-queue',
    { params: { limit: 50, ...(cursor ? { cursor } : {}) } }
  );
  return data;
}

export async function moveTranscriptRequest(
  id: string,
  body: { intent_id: string; from_status: string; to_status: string }
): Promise<void> {
  await backendApi.post(`/grades/transcript-request-queue/${encodeURIComponent(id)}/moves`, body, {
    headers: { 'Idempotency-Key': body.intent_id },
  });
}
