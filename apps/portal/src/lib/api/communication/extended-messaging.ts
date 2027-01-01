/**
 * Communication API — Extended Communication Methods, Parent Messages, Broadcasts
 */

import { backendApi } from '../backendApi';
import type { CommunicationWithDetails } from '@/types/communication';
import { fetchCommunicationManagementPage } from './list-pages';

// ============================================================================
// EXTENDED COMMUNICATION METHODS (For Frontend Hooks)
// ============================================================================

export async function fetchTenantCommunications(
  tenantId: string,
  limit: number = 20
): Promise<CommunicationWithDetails[]> {
  void tenantId;
  const page = await fetchCommunicationManagementPage(limit);
  return page.data;
}

export async function createCommunicationDraft(
  payload: {
    type: string;
    subject?: string;
    body: string;
  },
  idempotencyKey: string
): Promise<CommunicationWithDetails> {
  const { data } = await backendApi.post<CommunicationWithDetails>('/communications', payload, {
    headers: { 'x-idempotency-key': idempotencyKey },
  });
  return data;
}

export async function fetchCommunicationRecipients(
  type: 'students' | 'parents' | 'staff',
  organizationId?: string
): Promise<Record<string, unknown>[]> {
  const { data } = await backendApi.get<Record<string, unknown>[]>(
    `/communications/recipients/${type}`,
    {
      params: organizationId ? { organizationId } : undefined,
    }
  );
  return data;
}

export async function addCommunicationRecipients(payload: {
  communicationId: string;
  recipients: Array<{ recipient_id: string; recipient_type: 'student' | 'parent' | 'staff' }>;
}) {
  const { data } = await backendApi.post('/communications/recipients', payload);
  return data;
}

export async function sendCommunicationById(id: string): Promise<{ id: string }> {
  const { data } = await backendApi.post<{ id: string }>(`/communications/${id}/send`);
  return data;
}

export interface UnreadMessage {
  id: string;
  type: string;
  subject: string;
  body: string;
  created_at: string;
  sent_at: string;
  sender_name?: string;
  profiles?: { full_name: string };
}

export async function fetchUnreadParentMessages(parentProfileId: string): Promise<UnreadMessage[]> {
  const { data } = await backendApi.get<UnreadMessage[]>('/communications/messages/unread', {
    params: { parentProfileId },
  });
  return data;
}

export interface StudentAnnouncement {
  id: string;
  subject: string;
  body: string;
  created_at: string;
  sent_at: string;
  sender_name?: string;
  profiles?: { full_name: string };
}

export async function fetchStudentAnnouncements(): Promise<StudentAnnouncement[]> {
  const { data } = await backendApi.get<StudentAnnouncement[]>(
    '/communications/announcements/student'
  );
  return data;
}

export async function sendBroadcastByRecipientType(input: {
  subject: string;
  body: string;
  priority?: string;
  recipientType: string;
}): Promise<{ message: Record<string, unknown>; recipientCount: number }> {
  const { data } = await backendApi.post('/communication/messages/broadcast', input);
  return data;
}

// ============================================================================
// PARENT COMMUNICATION CENTER
// ============================================================================

export interface CommunicationMessage {
  id: string;
  type: 'sms' | 'email' | 'whatsapp' | 'push';
  content: string;
  timestamp: string;
  status: 'sent' | 'delivered' | 'read' | 'failed' | 'pending';
  sender: string;
}

export async function fetchStudentCommunicationMessages(
  studentId: string
): Promise<CommunicationMessage[]> {
  const { data } = await backendApi.get<CommunicationMessage[]>(
    `/communication/messages/student/${studentId}`
  );
  return data;
}

export async function sendParentToSchoolMessage(studentId: string, body: string): Promise<void> {
  await backendApi.post('/communication/messages/parent-to-school', { studentId, body });
}
