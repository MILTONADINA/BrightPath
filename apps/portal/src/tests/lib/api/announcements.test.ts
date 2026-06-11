/**
 * Tests for lib/api/announcements.ts
 *
 * Note: announcements.ts imports from '@/lib/api/backendApi'
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  fetchAnnouncements,
  fetchAnnouncementById,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  publishAnnouncement,
  unpublishAnnouncement,
  pinAnnouncement,
  getActiveAnnouncements,
} from '@/lib/api/announcements';

describe('api/announcements', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: { id: 'new' } });
    mockPatch.mockResolvedValue({ data: { id: 'updated' } });
    mockDelete.mockResolvedValue({});
  });

  it('fetchAnnouncements calls GET /announcements', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'ann1', title: 'School Update' }] });
    const result = await fetchAnnouncements();
    expect(mockGet).toHaveBeenCalledWith('/announcements', { params: undefined });
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe('School Update');
  });

  it('fetchAnnouncements passes filters', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchAnnouncements({ category: 'academic', isPublished: true, limit: 5 });
    expect(mockGet).toHaveBeenCalledWith('/announcements', {
      params: { category: 'academic', isPublished: true, limit: 5 },
    });
  });

  it('fetchAnnouncementById calls GET /announcements/:id', async () => {
    mockGet.mockResolvedValue({ data: { id: 'ann1', title: 'Exam Notice', content: 'Exams start next week' } });
    const result = await fetchAnnouncementById('ann1');
    expect(mockGet).toHaveBeenCalledWith('/announcements/ann1');
    expect(result.title).toBe('Exam Notice');
  });

  it('createAnnouncement calls POST /announcements', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ann1', title: 'Holiday Notice', is_published: false } });
    const result = await createAnnouncement({
      title: 'Holiday Notice',
      content: 'School closes December 20th',
      category: 'holiday',
      target_audience: 'all',
    });
    expect(mockPost).toHaveBeenCalledWith('/announcements', expect.objectContaining({ title: 'Holiday Notice' }));
    expect(result.id).toBe('ann1');
  });

  it('createAnnouncement ignores authorId parameter', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ann2' } });
    await createAnnouncement({
      title: 'Test',
      content: 'Test content',
      category: 'general',
      target_audience: 'students',
    }, 'user123');
    // authorId is unused in call, POST should still go to /announcements
    expect(mockPost).toHaveBeenCalledWith('/announcements', expect.any(Object));
  });

  it('updateAnnouncement calls PATCH /announcements/:id', async () => {
    mockPatch.mockResolvedValue({ data: { id: 'ann1', title: 'Updated Title' } });
    const result = await updateAnnouncement('ann1', { title: 'Updated Title' });
    expect(mockPatch).toHaveBeenCalledWith('/announcements/ann1', { title: 'Updated Title' });
    expect(result.title).toBe('Updated Title');
  });

  it('deleteAnnouncement calls DELETE /communication/announcements/:id', async () => {
    await deleteAnnouncement('ann1');
    expect(mockDelete).toHaveBeenCalledWith('/communication/announcements/ann1');
  });

  it('publishAnnouncement calls POST /announcements/:id/publish', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ann1', is_published: true } });
    const result = await publishAnnouncement('ann1');
    expect(mockPost).toHaveBeenCalledWith('/announcements/ann1/publish');
    expect(result.is_published).toBe(true);
  });

  it('unpublishAnnouncement calls POST /announcements/:id/unpublish', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ann1', is_published: false } });
    const result = await unpublishAnnouncement('ann1');
    expect(mockPost).toHaveBeenCalledWith('/announcements/ann1/unpublish');
    expect(result.is_published).toBe(false);
  });

  it('pinAnnouncement calls PATCH /announcements/:id with is_pinned', async () => {
    mockPatch.mockResolvedValue({ data: { id: 'ann1', is_pinned: true } });
    const result = await pinAnnouncement('ann1', true);
    expect(mockPatch).toHaveBeenCalledWith('/announcements/ann1', { is_pinned: true });
    expect(result.is_pinned).toBe(true);
  });

  it('pinAnnouncement can unpin', async () => {
    mockPatch.mockResolvedValue({ data: { id: 'ann1', is_pinned: false } });
    await pinAnnouncement('ann1', false);
    expect(mockPatch).toHaveBeenCalledWith('/announcements/ann1', { is_pinned: false });
  });

  it('getActiveAnnouncements calls GET /announcements/active', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'ann1', is_published: true }] });
    const result = await getActiveAnnouncements();
    expect(mockGet).toHaveBeenCalledWith('/announcements/active');
    expect(result).toHaveLength(1);
  });
});
