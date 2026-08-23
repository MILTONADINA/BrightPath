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

// R31-04 (R31-05): repointed off the bare /announcements* paths onto the real
// backend CommunicationAnnouncementsController (@Controller('communication'),
// @Get/@Post/@Patch/@Delete('announcements...')). The backend has no
// publish/unpublish/active routes; publish state is a PATCH on the announcement
// (is_published — the real `announcements` column), and the "active" list is the
// standard list endpoint.
export async function fetchAnnouncements(filters?: {
  type?: Announcement['category'];
  target_audience?: Announcement['target_audience'];
  classId?: string;
  page?: number;
  limit?: number;
}): Promise<Announcement[]> {
  const { data } = await backendApi.get<Announcement[] | { data: Announcement[] }>(
    '/communication/announcements',
    { params: filters },
  );
  // Backend paginates ({ data, meta }); backendApi unwraps only the outer
  // {success,data} envelope, so `data` here is the inner page object — return its array.
  return Array.isArray(data) ? data : (data?.data ?? []);
}

export async function fetchAnnouncementById(id: string): Promise<Announcement> {
  const { data } = await backendApi.get<Announcement>(`/communication/announcements/${id}`);
  return data;
}

export async function createAnnouncement(
  input: CreateAnnouncementInput,
  _authorId?: string
): Promise<Announcement> {
  const { data } = await backendApi.post<Announcement>('/communication/announcements', input);
  return data;
}

export async function updateAnnouncement(
  id: string,
  input: Partial<CreateAnnouncementInput>
): Promise<Announcement> {
  const { data } = await backendApi.patch<Announcement>(`/communication/announcements/${id}`, input);
  return data;
}

export async function deleteAnnouncement(id: string): Promise<void> {
  await backendApi.delete(`/communication/announcements/${id}`);
}

export async function publishAnnouncement(id: string): Promise<Announcement> {
  // No dedicated publish route exists — set the real `is_published` column via PATCH.
  const { data } = await backendApi.patch<Announcement>(`/communication/announcements/${id}`, {
    is_published: true,
  });
  return data;
}

export async function unpublishAnnouncement(id: string): Promise<Announcement> {
  const { data } = await backendApi.patch<Announcement>(`/communication/announcements/${id}`, {
    is_published: false,
  });
  return data;
}

// Pinning is not yet backed by a DB column. The `announcements` model has no
// `is_pinned` field, so PATCHing it would 400 (whitelist) — fail loudly instead
// of pretending it persisted. Enabling this requires an owner-gated migration
// adding `is_pinned boolean default false` to `announcements`, then wiring it
// into CommUpdateAnnouncementDto + AnnouncementsService.update's allowlist.
export async function pinAnnouncement(_id: string, _isPinned: boolean): Promise<Announcement> {
  throw new Error('Pinning announcements is not yet available.');
}

export async function getActiveAnnouncements(): Promise<Announcement[]> {
  // No dedicated /active route — the standard list endpoint returns announcements.
  // It paginates ({ data, meta }); unwrap the inner array (see fetchAnnouncements).
  const { data } = await backendApi.get<Announcement[] | { data: Announcement[] }>(
    '/communication/announcements',
  );
  return Array.isArray(data) ? data : (data?.data ?? []);
}
