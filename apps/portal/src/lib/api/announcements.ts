/**
 * Announcements API Service
 *
 * Handles school-wide announcements.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================
// Types
// ============================================

export interface Announcement {
  id: string;
  tenant_id: string;
  title: string;
  content: string;
  category: 'general' | 'academic' | 'event' | 'emergency' | 'holiday' | 'exam';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  target_audience: 'all' | 'students' | 'staff' | 'parents' | 'specific_class';
  target_class_ids?: string[];
  publish_date: string;
  expiry_date?: string;
  is_published: boolean;
  is_pinned: boolean;
  attachment_url?: string;
  author_id: string;
  created_at: string;
  updated_at: string;
  author?: { id: string; first_name: string; last_name: string };
}

export interface CreateAnnouncementInput {
  title: string;
  content: string;
  category: Announcement['category'];
  priority?: Announcement['priority'];
  target_audience: Announcement['target_audience'];
  target_class_ids?: string[];
  publish_date?: string;
  expiry_date?: string;
  is_pinned?: boolean;
  attachment_url?: string;
}

// ============================================
// API Functions
// ============================================

export async function fetchAnnouncements(filters?: {
  category?: Announcement['category'];
  targetAudience?: Announcement['target_audience'];
  isPublished?: boolean;
  limit?: number;
}): Promise<Announcement[]> {
  const { data } = await backendApi.get<Announcement[]>('/announcements', { params: filters });
  return data;
}

export async function fetchAnnouncementById(id: string): Promise<Announcement> {
  const { data } = await backendApi.get<Announcement>(`/announcements/${id}`);
  return data;
}

export async function createAnnouncement(
  input: CreateAnnouncementInput,
  _authorId?: string
): Promise<Announcement> {
  const { data } = await backendApi.post<Announcement>('/announcements', input);
  return data;
}

export async function updateAnnouncement(
  id: string,
  input: Partial<CreateAnnouncementInput>
): Promise<Announcement> {
  const { data } = await backendApi.patch<Announcement>(`/announcements/${id}`, input);
  return data;
}

export async function deleteAnnouncement(id: string): Promise<void> {
  await backendApi.delete(`/communication/announcements/${id}`);
}

export async function publishAnnouncement(id: string): Promise<Announcement> {
  const { data } = await backendApi.post<Announcement>(`/announcements/${id}/publish`);
  return data;
}

export async function unpublishAnnouncement(id: string): Promise<Announcement> {
  const { data } = await backendApi.post<Announcement>(`/announcements/${id}/unpublish`);
  return data;
}

export async function pinAnnouncement(id: string, isPinned: boolean): Promise<Announcement> {
  const { data } = await backendApi.patch<Announcement>(`/announcements/${id}`, {
    is_pinned: isPinned,
  });
  return data;
}

export async function getActiveAnnouncements(): Promise<Announcement[]> {
  const { data } = await backendApi.get<Announcement[]>('/announcements/active');
  return data;
}
